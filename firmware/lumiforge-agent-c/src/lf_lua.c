#include "lf_lua.h"
#include <stdio.h>
#include <string.h>

static bool lf_lua_script_uses_blocked_api(const char *script) {
  if (!script) return true;
  return strstr(script, "os.execute") != 0 ||
         strstr(script, "io.") != 0 ||
         strstr(script, "require(") != 0 ||
         strstr(script, "dofile(") != 0 ||
         strstr(script, "loadfile(") != 0 ||
         strstr(script, "debug.") != 0 ||
         strstr(script, "package.") != 0;
}

static void lf_lua_append(char *target, size_t target_size, size_t *len, const char *source) {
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

static void lf_lua_copy_result(lf_text_t *output, const char *status, const char *detail) {
  if (!output) return;
  output->data[0] = '\0';
  output->len = 0U;
  lf_lua_append(output->data, sizeof(output->data), &output->len, "{\"engine\":\"lumiforge-lua-preview\",\"status\":\"");
  lf_lua_append(output->data, sizeof(output->data), &output->len, status ? status : "error");
  lf_lua_append(output->data, sizeof(output->data), &output->len, "\",\"detail\":\"");
  lf_lua_append(output->data, sizeof(output->data), &output->len, detail ? detail : "");
  lf_lua_append(output->data, sizeof(output->data), &output->len, "\"}");
}

lf_status_t lf_lua_run_script_preview(
  const char *script,
  const lf_lua_sandbox_t *sandbox,
  lf_text_t *output
) {
  if (!script || !sandbox || !output) return LF_ERR_INVALID_ARG;
  if (lf_lua_script_uses_blocked_api(script)) {
    lf_lua_copy_result(output, "permission_denied", "blocked Lua API");
    return LF_ERR_TOOL;
  }
  if (strstr(script, "memory.append") != 0 && !sandbox->allow_memory) {
    lf_lua_copy_result(output, "permission_denied", "memory permission required");
    return LF_ERR_TOOL;
  }
  if (strstr(script, "tool.call") != 0 && !sandbox->allow_tool_calls) {
    lf_lua_copy_result(output, "permission_denied", "tool permission required");
    return LF_ERR_TOOL;
  }

  const char *return_stmt = strstr(script, "return ");
  if (return_stmt) {
    lf_lua_copy_result(output, "ok", return_stmt + 7);
  } else {
    lf_lua_copy_result(output, "ok", "script accepted by preview shim");
  }
  return LF_OK;
}

static lf_status_t lf_tool_lua_run_script(struct lf_agent_context *agent, const char *input, lf_text_t *output) {
  (void)agent;
  lf_lua_sandbox_t sandbox = {
    .allow_memory = true,
    .allow_tool_calls = false,
    .timeout_ms = 1000U
  };
  return lf_lua_run_script_preview(input, &sandbox, output);
}

lf_tool_t lf_builtin_tool_lua_run_script(void) {
  lf_tool_t tool;
  memset(&tool, 0, sizeof(tool));
  (void)snprintf(tool.id, sizeof(tool.id), "lua_run_script");
  (void)snprintf(tool.description, sizeof(tool.description), "Run a Lua script through the LumiForge preview sandbox.");
  tool.visible_to_llm = true;
  tool.handler = lf_tool_lua_run_script;
  return tool;
}
