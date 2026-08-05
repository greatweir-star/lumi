#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "esp_vfs_fat.h"
#include "lf_agent.h"
#include "lf_debug_rpc.h"
#include "lf_lua.h"
#include "lf_memory.h"
#include "lf_platform_espidf.h"
#include <stdio.h>
#include <string.h>

static const char *TAG = "lumi_agent_demo";
static wl_handle_t s_storage_wl_handle = WL_INVALID_HANDLE;

typedef struct {
  lf_agent_context_t *agent;
  lf_debug_rpc_config_t config;
} demo_rpc_task_context_t;

static lf_status_t demo_llm_complete(const char *prompt, lf_text_t *out_text, void *user_data) {
  (void)user_data;
  if (!out_text) return LF_ERR_INVALID_ARG;
  ESP_LOGI(TAG, "LLM prompt preview:\n%s", prompt ? prompt : "");
  (void)snprintf(out_text->data, sizeof(out_text->data), "%s", "LumiForge ESP-IDF Agent demo received your event.");
  out_text->len = strlen(out_text->data);
  return LF_OK;
}

static lf_status_t demo_output(const char *channel, const char *content, void *user_data) {
  (void)user_data;
  ESP_LOGI(TAG, "agent output channel=%s content=%s", channel ? channel : "local", content ? content : "");
  return LF_OK;
}

static void demo_mount_runtimefs(void) {
  esp_vfs_fat_mount_config_t mount_config = {
    .format_if_mount_failed = false,
    .max_files = 8,
    .allocation_unit_size = 4096
  };
  esp_err_t err = esp_vfs_fat_spiflash_mount_ro("/fatfs", "runtimefs", &mount_config);
  if (err == ESP_OK) {
    ESP_LOGI(TAG, "mounted runtimefs partition at /fatfs");
  } else {
    ESP_LOGW(TAG, "runtimefs mount skipped or failed: %s", esp_err_to_name(err));
  }
}

static void demo_mount_storage(void) {
  esp_vfs_fat_mount_config_t mount_config = {
    .format_if_mount_failed = true,
    .max_files = 8,
    .allocation_unit_size = 4096
  };
  esp_err_t err = esp_vfs_fat_spiflash_mount_rw_wl("/storage", "storage", &mount_config, &s_storage_wl_handle);
  if (err == ESP_OK) {
    ESP_LOGI(TAG, "mounted writable storage partition at /storage");
  } else {
    ESP_LOGW(TAG, "storage mount skipped or failed: %s", esp_err_to_name(err));
  }
}

static void demo_debug_rpc_task(void *arg) {
  demo_rpc_task_context_t *context = (demo_rpc_task_context_t *)arg;
  char line[LF_MAX_TEXT];
  ESP_LOGI(TAG, "serial JSON-RPC task ready");
  while (true) {
    if (fgets(line, sizeof(line), stdin) == NULL) {
      vTaskDelay(pdMS_TO_TICKS(100));
      continue;
    }
    if (line[0] == '\0' || line[0] == '\n' || line[0] == '\r') continue;
    lf_text_t response = lf_text_empty();
    (void)lf_debug_rpc_handle_line(context->agent, &context->config, line, &response);
    if (response.len > 0U) {
      printf("%s\n", response.data);
      fflush(stdout);
    }
  }
}

void app_main(void) {
  ESP_LOGI(TAG, "LumiForge ESP-IDF Agent demo starting");
  demo_mount_runtimefs();
  demo_mount_storage();

  lf_platform_t platform;
  lf_espidf_platform_config_t platform_config = {
    .tag = TAG,
    .storage_root = "/fatfs"
  };
  lf_status_t status = lf_espidf_platform_create(&platform_config, &platform);
  if (status != LF_OK) {
    ESP_LOGE(TAG, "failed to create ESP-IDF platform adapter: %d", (int)status);
    return;
  }

  lf_memory_store_t memory = {
    .memory_path = "/storage/memory/MEMORY.md",
    .user_path = "/storage/memory/user.md",
    .soul_path = "/storage/memory/soul.md",
    .identity_path = "/storage/memory/identity.md",
    .read = lf_espidf_storage_read,
    .write = lf_espidf_storage_write,
    .user_data = platform.user_data
  };

  lf_agent_config_t config = {
    .agent_id = "lumiforge-esp32s3-demo",
    .persona = "You are a LumiForge AI Native hardware agent running on ESP32-S3.",
    .llm_complete = demo_llm_complete,
    .output = demo_output,
    .llm_user_data = NULL,
    .output_user_data = NULL
  };

  lf_agent_context_t agent;
  status = lf_agent_init(&agent, &config);
  if (status != LF_OK) {
    ESP_LOGE(TAG, "failed to initialize agent: %d", (int)status);
    return;
  }
  lf_agent_attach_memory(&agent, &memory);
  lf_tool_t lua_tool = lf_builtin_tool_lua_run_script();
  (void)lf_agent_register_tool(&agent, &lua_tool);

  lf_router_rule_t boot_rule = {
    .id = "system.boot.memory",
    .enabled = true,
    .priority = 100,
    .type = LF_EVENT_TEXT,
    .source = "boot",
    .name = "text",
    .payload_contains = "hello",
    .action = "memory.append"
  };
  (void)lf_agent_add_router_rule(&agent, &boot_rule);

  lf_router_rule_t button_chat_rule = {
    .id = "button.single_click.chat",
    .enabled = true,
    .priority = 90,
    .type = LF_EVENT_BUTTON,
    .source = "button.primary",
    .name = "single_click",
    .payload_contains = "",
    .action = "agent.chat.start"
  };
  (void)lf_agent_add_router_rule(&agent, &button_chat_rule);

  lf_router_rule_t button_lua_rule = {
    .id = "button.double_click.lua",
    .enabled = true,
    .priority = 80,
    .type = LF_EVENT_BUTTON,
    .source = "button.primary",
    .name = "double_click",
    .payload_contains = "",
    .action = "lua.run_script"
  };
  (void)lf_agent_add_router_rule(&agent, &button_lua_rule);

  status = lf_agent_submit_text(&agent, "boot", "hello from ESP-IDF app_main");
  if (status != LF_OK) {
    ESP_LOGE(TAG, "failed to submit text event: %d", (int)status);
    return;
  }

  status = lf_agent_step(&agent);
  ESP_LOGI(TAG, "agent step status=%d", (int)status);

  static demo_rpc_task_context_t rpc_context;
  rpc_context.agent = &agent;
  rpc_context.config = (lf_debug_rpc_config_t) {
    .firmware_version = "lumiforge-runtime-esp32s3@0.2.0",
    .transport = "web_serial_line_delimited_json",
    .allow_event_inject = true,
    .allow_lua = true
  };
  if (xTaskCreate(demo_debug_rpc_task, "lumi_debug_rpc", 4096, &rpc_context, 5, NULL) != pdPASS) {
    ESP_LOGE(TAG, "failed to start serial JSON-RPC task");
  }

  while (true) {
    vTaskDelay(pdMS_TO_TICKS(5000));
    ESP_LOGI(TAG, "LumiForge ESP-IDF Agent demo heartbeat");
  }
}
