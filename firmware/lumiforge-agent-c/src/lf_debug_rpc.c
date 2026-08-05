#include "lf_debug_rpc.h"
#include "lf_lua.h"
#include <ctype.h>
#include <stdio.h>
#include <string.h>

typedef struct {
  char value[LF_MAX_ID];
  bool present;
  bool quoted;
} lf_rpc_id_t;

static void lf_rpc_append(char *target, size_t target_size, size_t *len, const char *source) {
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

static void lf_rpc_append_escaped(char *target, size_t target_size, size_t *len, const char *source) {
  if (!source) source = "";
  for (const char *cursor = source; *cursor != '\0'; cursor++) {
    if (*cursor == '"' || *cursor == '\\') {
      char escaped[3] = {'\\', *cursor, '\0'};
      lf_rpc_append(target, target_size, len, escaped);
    } else if (*cursor == '\n') {
      lf_rpc_append(target, target_size, len, "\\n");
    } else if (*cursor == '\r') {
      lf_rpc_append(target, target_size, len, "\\r");
    } else {
      char one[2] = {*cursor, '\0'};
      lf_rpc_append(target, target_size, len, one);
    }
  }
}

static const char *lf_rpc_find_value(const char *json, const char *key) {
  if (!json || !key) return 0;
  char pattern[64];
  (void)snprintf(pattern, sizeof(pattern), "\"%s\"", key);
  const char *found = strstr(json, pattern);
  if (!found) return 0;
  const char *colon = strchr(found + strlen(pattern), ':');
  if (!colon) return 0;
  colon++;
  while (*colon != '\0' && isspace((unsigned char)*colon)) colon++;
  return colon;
}

static bool lf_rpc_extract_string(const char *json, const char *key, char *out, size_t out_size) {
  if (!out || out_size == 0U) return false;
  out[0] = '\0';
  const char *value = lf_rpc_find_value(json, key);
  if (!value || *value != '"') return false;
  value++;

  size_t len = 0U;
  while (*value != '\0' && *value != '"' && len < out_size - 1U) {
    if (*value == '\\' && value[1] != '\0') {
      value++;
      if (*value == 'n') {
        out[len++] = '\n';
      } else if (*value == 'r') {
        out[len++] = '\r';
      } else {
        out[len++] = *value;
      }
      value++;
      continue;
    }
    out[len++] = *value++;
  }
  out[len] = '\0';
  return true;
}

static lf_rpc_id_t lf_rpc_extract_id(const char *json) {
  lf_rpc_id_t id;
  memset(&id, 0, sizeof(id));
  const char *value = lf_rpc_find_value(json, "id");
  if (!value) return id;
  id.present = true;
  if (*value == '"') {
    id.quoted = true;
    (void)lf_rpc_extract_string(json, "id", id.value, sizeof(id.value));
    return id;
  }
  size_t len = 0U;
  while (*value != '\0' && *value != ',' && *value != '}' && !isspace((unsigned char)*value) && len < sizeof(id.value) - 1U) {
    id.value[len++] = *value++;
  }
  id.value[len] = '\0';
  return id;
}

static void lf_rpc_append_id(char *target, size_t target_size, size_t *len, const lf_rpc_id_t *id) {
  if (!id || !id->present || id->value[0] == '\0') {
    lf_rpc_append(target, target_size, len, "null");
    return;
  }
  if (id->quoted) {
    lf_rpc_append(target, target_size, len, "\"");
    lf_rpc_append_escaped(target, target_size, len, id->value);
    lf_rpc_append(target, target_size, len, "\"");
    return;
  }
  lf_rpc_append(target, target_size, len, id->value);
}

static void lf_rpc_begin_response(lf_text_t *out_line, const lf_rpc_id_t *id, const char *member) {
  out_line->data[0] = '\0';
  out_line->len = 0U;
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"jsonrpc\":\"2.0\",\"id\":");
  lf_rpc_append_id(out_line->data, sizeof(out_line->data), &out_line->len, id);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, ",\"");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, member);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\":");
}

static lf_status_t lf_rpc_error(lf_text_t *out_line, const lf_rpc_id_t *id, int code, const char *message) {
  lf_rpc_begin_response(out_line, id, "error");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"code\":");
  char code_text[16];
  (void)snprintf(code_text, sizeof(code_text), "%d", code);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, code_text);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, ",\"message\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, message);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"}}");
  return LF_ERR_INVALID_ARG;
}

static lf_event_type_t lf_rpc_event_type_from_text(const char *type) {
  if (!type) return LF_EVENT_SYSTEM;
  if (strcmp(type, "button") == 0) return LF_EVENT_BUTTON;
  if (strcmp(type, "timer") == 0) return LF_EVENT_TIMER;
  if (strcmp(type, "sensor") == 0) return LF_EVENT_SENSOR;
  if (strcmp(type, "im") == 0) return LF_EVENT_IM;
  if (strcmp(type, "system") == 0) return LF_EVENT_SYSTEM;
  if (strcmp(type, "tool_result") == 0) return LF_EVENT_TOOL_RESULT;
  if (strcmp(type, "text") == 0) return LF_EVENT_TEXT;
  return LF_EVENT_SYSTEM;
}

static const char *lf_rpc_event_type_to_text(lf_event_type_t type) {
  switch (type) {
    case LF_EVENT_TEXT: return "text";
    case LF_EVENT_BUTTON: return "button";
    case LF_EVENT_TIMER: return "timer";
    case LF_EVENT_SENSOR: return "sensor";
    case LF_EVENT_IM: return "im";
    case LF_EVENT_SYSTEM: return "system";
    case LF_EVENT_TOOL_RESULT: return "tool_result";
    default: return "none";
  }
}

static lf_event_t lf_rpc_event_from_line(const char *line) {
  lf_event_t event;
  memset(&event, 0, sizeof(event));

  char type[LF_MAX_ID];
  if (!lf_rpc_extract_string(line, "type", type, sizeof(type))) {
    (void)snprintf(type, sizeof(type), "%s", "system");
  }
  event.type = lf_rpc_event_type_from_text(type);
  if (!lf_rpc_extract_string(line, "source", event.source, sizeof(event.source))) {
    (void)snprintf(event.source, sizeof(event.source), "%s", "debugger");
  }
  if (!lf_rpc_extract_string(line, "name", event.name, sizeof(event.name))) {
    (void)snprintf(event.name, sizeof(event.name), "%s", type);
  }
  if (!lf_rpc_extract_string(line, "text", event.payload.data, sizeof(event.payload.data)) &&
      !lf_rpc_extract_string(line, "payloadText", event.payload.data, sizeof(event.payload.data))) {
    (void)snprintf(event.payload.data, sizeof(event.payload.data), "%s", "debugger event");
  }
  event.payload.len = strlen(event.payload.data);
  return event;
}

static void lf_rpc_append_match_result(lf_text_t *out_line, const lf_event_t *event, const lf_router_rule_t *rule, bool matched, int step_status) {
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"event\":{\"type\":\"");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, lf_rpc_event_type_to_text(event->type));
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"source\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, event->source);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"name\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, event->name);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"},\"matched\":");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, matched ? "true" : "false");
  if (matched && rule) {
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, ",\"ruleId\":\"");
    lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, rule->id);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"action\":\"");
    lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, rule->action);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"");
  }
  if (step_status != 9999) {
    char status_text[24];
    (void)snprintf(status_text, sizeof(status_text), "%d", step_status);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, ",\"stepStatus\":");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, status_text);
  }
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "}");
}

static void lf_rpc_success_runtime_state(
  lf_text_t *out_line,
  const lf_rpc_id_t *id,
  lf_agent_context_t *agent,
  const lf_debug_rpc_config_t *config
) {
  lf_rpc_begin_response(out_line, id, "result");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"device\":{\"id\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, agent->config.agent_id);
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"name\":\"ESP32-S3\",\"status\":\"serial_connected\",\"firmware\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, config->firmware_version ? config->firmware_version : "dev");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"protocol\":\"lumiforge-json-rpc-0.1\",\"source\":\"serial\"},");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"capabilities\":[],\"eventRouter\":[],\"files\":[],\"logs\":[\"serial RPC\"],");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"memory\":{\"records\":[],\"index\":{\"tags\":{},\"byKind\":{},\"privateCount\":0},\"digest\":\"firmware demo memory\"},");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"luaScripts\":[],\"llmProviders\":[],\"lastEvents\":[],\"lastRouterMatches\":[],\"lastLuaRuns\":[]}}");
}

static void lf_rpc_success_ping(lf_text_t *out_line, const lf_rpc_id_t *id, const lf_debug_rpc_config_t *config) {
  lf_rpc_begin_response(out_line, id, "result");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"ok\":true,\"protocol\":\"lumiforge-json-rpc-0.1\",\"transport\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, config->transport ? config->transport : "serial");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"firmware\":\"");
  lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, config->firmware_version ? config->firmware_version : "dev");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"}}");
}

static lf_status_t lf_rpc_success(lf_text_t *out_line, const lf_rpc_id_t *id, const char *result_json) {
  lf_rpc_begin_response(out_line, id, "result");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, result_json ? result_json : "{}");
  lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "}");
  return LF_OK;
}

lf_status_t lf_debug_rpc_handle_line(
  lf_agent_context_t *agent,
  const lf_debug_rpc_config_t *config,
  const char *line,
  lf_text_t *out_line
) {
  if (!agent || !config || !line || !out_line) return LF_ERR_INVALID_ARG;

  lf_rpc_id_t id = lf_rpc_extract_id(line);
  char method[LF_MAX_ID];
  if (!lf_rpc_extract_string(line, "method", method, sizeof(method))) {
    return lf_rpc_error(out_line, &id, -32600, "Invalid JSON-RPC request");
  }

  if (strcmp(method, "ping") == 0) {
    lf_rpc_success_ping(out_line, &id, config);
    return LF_OK;
  }
  if (strcmp(method, "runtime.get_state") == 0) {
    lf_rpc_success_runtime_state(out_line, &id, agent, config);
    return LF_OK;
  }
  if (strcmp(method, "runtime.get_logs") == 0) {
    return lf_rpc_success(out_line, &id, "{\"logs\":[\"firmware serial JSON-RPC active\"]}");
  }
  if (strcmp(method, "fs.list") == 0) {
    return lf_rpc_success(out_line, &id, "{\"files\":[{\"path\":\"/fatfs/.lumiforge/runtime-fs.manifest.json\",\"kind\":\"manifest\",\"writable\":false},{\"path\":\"/fatfs/memory/MEMORY.md\",\"kind\":\"memory\",\"writable\":false},{\"path\":\"/storage/memory/MEMORY.md\",\"kind\":\"memory\",\"writable\":true}]}");
  }
  if (strcmp(method, "fs.read") == 0) {
    char path[128];
    if (!lf_rpc_extract_string(line, "path", path, sizeof(path))) {
      return lf_rpc_error(out_line, &id, -32602, "Missing path");
    }
    if (strncmp(path, "/fatfs/", 7) != 0 && strncmp(path, "/storage/", 9) != 0) {
      return lf_rpc_error(out_line, &id, -32010, "Path not allowed");
    }
    lf_text_t content = lf_text_empty();
    lf_status_t status = lf_memory_read_file(&agent->memory, path, &content);
    if (status != LF_OK) return lf_rpc_error(out_line, &id, -32004, "File not found");
    if (content.len > 220U) {
      content.data[220] = '\0';
      content.len = 220U;
    }
    lf_rpc_begin_response(out_line, &id, "result");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"path\":\"");
    lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, path);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"content\":\"");
    lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, content.data);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\"}}");
    return LF_OK;
  }
  if (strcmp(method, "fs.write") == 0) {
    char path[128];
    char content[LF_MAX_TEXT];
    if (!lf_rpc_extract_string(line, "path", path, sizeof(path))) {
      return lf_rpc_error(out_line, &id, -32602, "Missing path");
    }
    if (!lf_rpc_extract_string(line, "content", content, sizeof(content))) {
      return lf_rpc_error(out_line, &id, -32602, "Missing content");
    }
    if (strncmp(path, "/storage/", 9) != 0) {
      return lf_rpc_error(out_line, &id, -32010, "Only /storage paths are writable in firmware demo");
    }
    lf_status_t status = lf_memory_write_file(&agent->memory, path, content);
    if (status != LF_OK) return lf_rpc_error(out_line, &id, -32005, "File write failed");
    return lf_rpc_success(out_line, &id, "{\"ok\":true}");
  }
  if (strcmp(method, "memory.append") == 0) {
    char text[LF_MAX_TEXT];
    if (!lf_rpc_extract_string(line, "text", text, sizeof(text))) {
      return lf_rpc_error(out_line, &id, -32602, "Missing text");
    }
    lf_status_t status = lf_memory_append_line(&agent->memory, agent->memory.memory_path, text);
    if (status != LF_OK) return lf_rpc_error(out_line, &id, -32006, "Memory append failed");
    return lf_rpc_success(out_line, &id, "{\"ok\":true}");
  }
  if (strcmp(method, "memory.search") == 0) {
    return lf_rpc_success(out_line, &id, "{\"results\":[],\"note\":\"firmware demo search not implemented\"}");
  }
  if (strcmp(method, "router.match") == 0) {
    lf_event_t event = lf_rpc_event_from_line(line);
    lf_router_rule_t rule;
    bool matched = lf_event_router_match_first(&agent->router, &event, &rule) == LF_OK;
    lf_rpc_begin_response(out_line, &id, "result");
    lf_rpc_append_match_result(out_line, &event, matched ? &rule : 0, matched, 9999);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "}");
    return LF_OK;
  }
  if (strcmp(method, "event.inject") == 0) {
    if (!config->allow_event_inject) return lf_rpc_error(out_line, &id, -32010, "event.inject disabled");
    lf_event_t event = lf_rpc_event_from_line(line);
    lf_router_rule_t rule;
    bool matched = lf_event_router_match_first(&agent->router, &event, &rule) == LF_OK;
    lf_status_t emit_status = lf_agent_emit(agent, &event);
    lf_status_t step_status = emit_status == LF_OK ? lf_agent_step(agent) : emit_status;
    lf_rpc_begin_response(out_line, &id, "result");
    lf_rpc_append_match_result(out_line, &event, matched ? &rule : 0, matched, (int)step_status);
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "}");
    return step_status == LF_OK ? LF_OK : step_status;
  }
  if (strcmp(method, "lua.run_script") == 0) {
    if (!config->allow_lua) return lf_rpc_error(out_line, &id, -32011, "lua.run_script disabled");
    char script[LF_MAX_TEXT];
    char script_id[LF_MAX_ID];
    bool has_script = lf_rpc_extract_string(line, "script", script, sizeof(script));
    bool has_script_id = lf_rpc_extract_string(line, "scriptId", script_id, sizeof(script_id));
    if (!has_script && has_script_id && strcmp(script_id, "button_chat") == 0) {
      (void)snprintf(script, sizeof(script), "%s", "log('button double click routed to Lua')\nmemory.append('User double-clicked the primary button.')\nreturn 'lua_button_chat_ok'");
      has_script = true;
    }
    if (!has_script) return lf_rpc_error(out_line, &id, -32602, "Missing Lua script");

    lf_lua_sandbox_t sandbox = {
      .allow_memory = true,
      .allow_tool_calls = false,
      .timeout_ms = 1000U
    };
    lf_text_t lua_output = lf_text_empty();
    lf_status_t status = lf_lua_run_script_preview(script, &sandbox, &lua_output);
    lf_rpc_begin_response(out_line, &id, "result");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "{\"scriptId\":\"");
    lf_rpc_append_escaped(out_line->data, sizeof(out_line->data), &out_line->len, has_script_id ? script_id : "inline");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "\",\"preview\":");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, lua_output.data[0] != '\0' ? lua_output.data : "{}");
    lf_rpc_append(out_line->data, sizeof(out_line->data), &out_line->len, "}}");
    return status;
  }

  return lf_rpc_error(out_line, &id, -32601, "Method not found");
}
