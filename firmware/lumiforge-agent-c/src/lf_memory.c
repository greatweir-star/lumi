#include "lf_memory.h"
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

lf_status_t lf_memory_read_file(lf_memory_store_t *store, const char *path, lf_text_t *out_text) {
  if (!store || !path || !out_text || !store->read) return LF_ERR_INVALID_ARG;
  return store->read(path, out_text, store->user_data);
}

lf_status_t lf_memory_write_file(lf_memory_store_t *store, const char *path, const char *content) {
  if (!store || !path || !content || !store->write) return LF_ERR_INVALID_ARG;
  return store->write(path, content, store->user_data);
}

lf_status_t lf_memory_append_line(lf_memory_store_t *store, const char *path, const char *line) {
  if (!store || !path || !line) return LF_ERR_INVALID_ARG;
  lf_text_t existing = lf_text_empty();
  lf_status_t read_status = lf_memory_read_file(store, path, &existing);
  if (read_status != LF_OK && read_status != LF_ERR_NOT_FOUND) return read_status;

  char merged[LF_MAX_TEXT];
  size_t merged_len = 0U;
  merged[0] = '\0';
  if (read_status == LF_OK && existing.len > 0U) {
    lf_append_cstr(merged, sizeof(merged), &merged_len, existing.data);
    lf_append_cstr(merged, sizeof(merged), &merged_len, "\n");
    lf_append_cstr(merged, sizeof(merged), &merged_len, line);
  } else {
    lf_append_cstr(merged, sizeof(merged), &merged_len, line);
  }
  return lf_memory_write_file(store, path, merged);
}
