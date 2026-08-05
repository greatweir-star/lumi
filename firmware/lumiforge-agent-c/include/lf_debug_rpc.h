#ifndef LF_DEBUG_RPC_H
#define LF_DEBUG_RPC_H

#include "lf_agent.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
  const char *firmware_version;
  const char *transport;
  bool allow_event_inject;
  bool allow_lua;
} lf_debug_rpc_config_t;

lf_status_t lf_debug_rpc_handle_line(
  lf_agent_context_t *agent,
  const lf_debug_rpc_config_t *config,
  const char *line,
  lf_text_t *out_line
);

#ifdef __cplusplus
}
#endif

#endif
