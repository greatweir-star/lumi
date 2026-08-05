#include "lf_agent.h"
#include <stdio.h>
#include <string.h>

static void lf_append_cstr(char *target, size_t target_size, size_t *len, const char *source) {
  if (!target || target_size == 0U || !len) return;
  if (!source) source = "";
  if (*len >= target_size - 1U) {
    target[target_size - 1U] = '\0';
    *len = target_size - 1U;
    return;
  }

  size_t available = target_size - 1U - *len;
  size_t source_len = strlen(source);
  size_t copy_len = source_len < available ? source_len : available;
  if (copy_len > 0U) {
    memcpy(target + *len, source, copy_len);
    *len += copy_len;
  }
  target[*len] = '\0';
}

static void lf_copy_text(lf_text_t *target, const char *source) {
  if (!target) return;
  if (!source) source = "";
  (void)snprintf(target->data, sizeof(target->data), "%s", source);
  target->len = strlen(target->data);
}

lf_status_t lf_agent_init(lf_agent_context_t *agent, const lf_agent_config_t *config) {
  if (!agent || !config || !config->agent_id) return LF_ERR_INVALID_ARG;
  memset(agent, 0, sizeof(*agent));
  agent->config = *config;
  lf_event_queue_init(&agent->events);
  lf_capability_registry_init(&agent->capabilities);
  lf_tool_registry_init(&agent->tools);
  lf_event_router_init(&agent->router);
  agent->scratch = lf_text_empty();
  return LF_OK;
}

void lf_agent_attach_memory(lf_agent_context_t *agent, const lf_memory_store_t *memory) {
  if (!agent || !memory) return;
  agent->memory = *memory;
}

lf_status_t lf_agent_register_capability(lf_agent_context_t *agent, const lf_capability_t *capability) {
  if (!agent) return LF_ERR_INVALID_ARG;
  return lf_capability_register(&agent->capabilities, capability);
}

lf_status_t lf_agent_register_tool(lf_agent_context_t *agent, const lf_tool_t *tool) {
  if (!agent) return LF_ERR_INVALID_ARG;
  return lf_tool_register(&agent->tools, tool);
}

lf_status_t lf_agent_add_router_rule(lf_agent_context_t *agent, const lf_router_rule_t *rule) {
  if (!agent) return LF_ERR_INVALID_ARG;
  return lf_event_router_add(&agent->router, rule);
}

lf_status_t lf_agent_emit(lf_agent_context_t *agent, const lf_event_t *event) {
  if (!agent) return LF_ERR_INVALID_ARG;
  return lf_event_push(&agent->events, event);
}

lf_status_t lf_agent_submit_text(lf_agent_context_t *agent, const char *source, const char *text) {
  if (!agent || !text) return LF_ERR_INVALID_ARG;
  lf_event_t event;
  memset(&event, 0, sizeof(event));
  event.type = LF_EVENT_TEXT;
  (void)snprintf(event.source, sizeof(event.source), "%s", source ? source : "local");
  (void)snprintf(event.name, sizeof(event.name), "%s", "text");
  lf_copy_text(&event.payload, text);
  return lf_agent_emit(agent, &event);
}

lf_status_t lf_agent_call_tool(lf_agent_context_t *agent, const char *tool_id, const char *input, lf_text_t *output) {
  if (!agent) return LF_ERR_INVALID_ARG;
  return lf_tool_call(&agent->tools, agent, tool_id, input, output);
}

static lf_status_t lf_agent_build_prompt(lf_agent_context_t *agent, const lf_event_t *event, lf_text_t *prompt) {
  if (!agent || !event || !prompt) return LF_ERR_INVALID_ARG;
  prompt->data[0] = '\0';
  prompt->len = 0U;

  char event_type[16];
  (void)snprintf(event_type, sizeof(event_type), "%d", (int)event->type);

  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "agent=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, agent->config.agent_id);
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\npersona=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, agent->config.persona);
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\nsource=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, event->source);
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\nname=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, event->name);
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\nevent=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, event_type);
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\ninput=");
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, event->payload.data);
  lf_router_rule_t matched_rule;
  if (lf_event_router_match_first(&agent->router, event, &matched_rule) == LF_OK) {
    lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\nrouter_rule=");
    lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, matched_rule.id);
    lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\nrouter_action=");
    lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, matched_rule.action);
  }
  lf_append_cstr(prompt->data, sizeof(prompt->data), &prompt->len, "\n");
  return LF_OK;
}

lf_status_t lf_agent_step(lf_agent_context_t *agent) {
  if (!agent) return LF_ERR_INVALID_ARG;
  lf_event_t event;
  lf_status_t status = lf_event_pop(&agent->events, &event);
  if (status != LF_OK) return status;

  lf_text_t prompt = lf_text_empty();
  lf_text_t reply = lf_text_empty();
  status = lf_agent_build_prompt(agent, &event, &prompt);
  if (status != LF_OK) return status;

  if (agent->memory.write && agent->memory.memory_path) {
    (void)lf_memory_append_line(&agent->memory, agent->memory.memory_path, event.payload.data);
  }

  if (agent->config.llm_complete) {
    status = agent->config.llm_complete(prompt.data, &reply, agent->config.llm_user_data);
  } else {
    lf_copy_text(&reply, "LumiForge agent received the event.");
    status = LF_OK;
  }

  if (status == LF_OK && agent->config.output) {
    return agent->config.output(event.source, reply.data, agent->config.output_user_data);
  }
  return status;
}
