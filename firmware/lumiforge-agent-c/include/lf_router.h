#ifndef LF_ROUTER_H
#define LF_ROUTER_H

#include "lf_event.h"

#ifdef __cplusplus
extern "C" {
#endif

#ifndef LF_MAX_ROUTER_RULES
#define LF_MAX_ROUTER_RULES 16
#endif

typedef struct {
  char id[LF_MAX_ID];
  bool enabled;
  int priority;
  lf_event_type_t type;
  char source[LF_MAX_ID];
  char name[LF_MAX_ID];
  char payload_contains[LF_MAX_ID];
  char action[LF_MAX_ID];
} lf_router_rule_t;

typedef struct {
  lf_router_rule_t rules[LF_MAX_ROUTER_RULES];
  size_t count;
} lf_event_router_t;

void lf_event_router_init(lf_event_router_t *router);
lf_status_t lf_event_router_add(lf_event_router_t *router, const lf_router_rule_t *rule);
lf_status_t lf_event_router_match_first(
  const lf_event_router_t *router,
  const lf_event_t *event,
  lf_router_rule_t *out_rule
);
bool lf_event_router_rule_matches(const lf_router_rule_t *rule, const lf_event_t *event);

#ifdef __cplusplus
}
#endif

#endif
