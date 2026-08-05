#include "lf_router.h"
#include <string.h>

void lf_event_router_init(lf_event_router_t *router) {
  if (!router) return;
  memset(router, 0, sizeof(*router));
}

lf_status_t lf_event_router_add(lf_event_router_t *router, const lf_router_rule_t *rule) {
  if (!router || !rule || rule->id[0] == '\0' || rule->action[0] == '\0') return LF_ERR_INVALID_ARG;
  for (size_t i = 0; i < router->count; i++) {
    if (strcmp(router->rules[i].id, rule->id) == 0) {
      router->rules[i] = *rule;
      return LF_OK;
    }
  }
  if (router->count >= LF_MAX_ROUTER_RULES) return LF_ERR_FULL;
  router->rules[router->count++] = *rule;
  return LF_OK;
}

bool lf_event_router_rule_matches(const lf_router_rule_t *rule, const lf_event_t *event) {
  if (!rule || !event || !rule->enabled) return false;
  if (rule->type != LF_EVENT_NONE && rule->type != event->type) return false;
  if (rule->source[0] != '\0' && strcmp(rule->source, event->source) != 0) return false;
  if (rule->name[0] != '\0' && strcmp(rule->name, event->name) != 0) return false;
  if (rule->payload_contains[0] != '\0' && strstr(event->payload.data, rule->payload_contains) == 0) return false;
  return true;
}

lf_status_t lf_event_router_match_first(
  const lf_event_router_t *router,
  const lf_event_t *event,
  lf_router_rule_t *out_rule
) {
  if (!router || !event || !out_rule) return LF_ERR_INVALID_ARG;
  const lf_router_rule_t *best = 0;
  for (size_t i = 0; i < router->count; i++) {
    const lf_router_rule_t *candidate = &router->rules[i];
    if (!lf_event_router_rule_matches(candidate, event)) continue;
    if (!best || candidate->priority > best->priority) best = candidate;
  }
  if (!best) return LF_ERR_NOT_FOUND;
  *out_rule = *best;
  return LF_OK;
}
