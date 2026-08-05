#ifndef LF_LUA_H
#define LF_LUA_H

#include "lf_agent.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
  bool allow_memory;
  bool allow_tool_calls;
  uint32_t timeout_ms;
} lf_lua_sandbox_t;

lf_status_t lf_lua_run_script_preview(
  const char *script,
  const lf_lua_sandbox_t *sandbox,
  lf_text_t *output
);

lf_tool_t lf_builtin_tool_lua_run_script(void);

#ifdef __cplusplus
}
#endif

#endif
