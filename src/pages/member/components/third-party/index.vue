<template>
  <div class="member-third-party">
    <h2 class="page-title">{{ t('member.settings.third_party_bind') }}</h2>

    <el-card class="content-card">
      <el-table :data="visibleThirdPartyList" style="width: 100%">
        <el-table-column type="index" label="序号" width="80" />
        <el-table-column :label="t('member.settings.platform')" width="160">
          <template #default="scope">
            <div class="platform-cell">
              <span class="platform-icon" :style="{ background: scope.row.color || '#909399' }">
                <Icon :icon="scope.row.icon || 'ri:links-fill'" :width="14" :height="14" color="#fff" />
              </span>
              <span class="platform-name">{{ scope.row.title || scope.row.name }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('member.settings.bind')" min-width="180">
          <template #default="scope">
            <div class="platform-detail">
              <img
                v-if="scope.row.info?.avatar"
                :src="scope.row.info.avatar"
                class="avatar"
                alt=""
              >
              <span>{{ scope.row.info?.account || '-' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="bind_time" :label="t('member.settings.bind_time')" width="180" />
        <el-table-column :label="t('member.settings.status')" width="120">
          <template #default="scope">
            <el-tag v-if="scope.row.binded" size="small" type="success">
              {{ t('member.settings.using') }}
            </el-tag>
            <el-tag v-else-if="!scope.row.enabled" size="small" type="info">
              {{ t('member.settings.not_enabled') }}
            </el-tag>
            <el-tag v-else size="small" type="warning">
              {{ t('member.settings.not_bound') }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="t('member.settings.options')" width="140" fixed="right">
          <template #default="scope">
            <el-button
              v-if="scope.row.binded"
              size="small"
              type="danger"
              @click="handleUnbind(scope.row)"
            >
              {{ t('member.settings.unbind') }}
            </el-button>
            <el-tooltip
              v-else-if="scope.row.web_visible === 0"
              :content="t('member.settings.unsupported_tip')"
              placement="top"
            >
              <span class="disabled-tip">{{ t('member.settings.unsupported') }}</span>
            </el-tooltip>
            <el-button
              v-else
              size="small"
              type="primary"
              :disabled="!scope.row.enabled"
              @click="handleBind(scope.row)"
            >
              {{ t('member.settings.bind') }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="qrDialogVisible" :title="qrDialogTitle" width="420px" center>
      <div class="qr-dialog-content">
        <div v-if="qrLoading" class="qr-state">
          <el-icon class="is-loading"><loading /></el-icon>
          <p>{{ t('member.settings.qr_generating') }}</p>
        </div>
        <div v-else-if="qrExpired" class="qr-state">
          <el-icon><warning /></el-icon>
          <p>{{ qrMessage || t('member.settings.qr_expired') }}</p>
          <el-button type="primary" @click="generateQrCode">
            {{ t('member.settings.qr_regenerate') }}
          </el-button>
        </div>
        <div v-else-if="qrSuccess" class="qr-state">
          <el-icon><success-filled /></el-icon>
          <p>{{ t('member.settings.qr_success') }}</p>
          <el-button type="primary" @click="closeQrDialog">
            {{ t('member.settings.confirm') }}
          </el-button>
        </div>
        <div v-else class="qr-code-container">
          <img :src="qrCode" alt="" class="qr-code">
          <p class="qr-tip">{{ t('member.settings.qr_tip', { name: currentBindItem?.name }) }}</p>
          <el-progress :percentage="qrProgress" :status="qrProgress === 100 ? 'success' : undefined" />
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Loading, SuccessFilled, Warning } from '@element-plus/icons-vue'

import type { ThirdPartyBinding } from '~/api/auth'
import {
  authorizeThirdParty,
  checkBindQrStatus,
  generateBindQrCode,
  getThirdPartyList,
  unbindThirdParty,
} from '~/api/auth'
import { t } from '~/composables/lang'
import { Icon } from '~/components/icon'

const thirdPartyList = ref<ThirdPartyBinding[]>([])
const visibleThirdPartyList = computed(() =>
  thirdPartyList.value.filter((item) => item.enabled === 1 && item.web_visible !== 0),
)

function errorMessage(error: unknown, fallback: string): string {
  return (error as { msg?: string } | null)?.msg || fallback
}

const qrDialogVisible = ref(false)
const qrDialogTitle = ref('')
const qrLoading = ref(false)
const qrExpired = ref(false)
const qrSuccess = ref(false)
const qrCode = ref('')
const qrMessage = ref('')
const qrProgress = ref(0)
const currentBindItem = ref<ThirdPartyBinding | null>(null)
const currentSceneId = ref('')
const bindPopup = ref<Window | null>(null)
const bindSceneId = ref('')
let qrTimer: ReturnType<typeof setInterval> | null = null

async function loadThirdPartyList() {
  try {
    thirdPartyList.value = await getThirdPartyList('member_bind')
  } catch (error) {
    console.error('加载第三方绑定列表失败', error)
  }
}

async function handleBind(item: ThirdPartyBinding) {
  if (item.binded) {
    await handleUnbind(item)
    return
  }
  if (item.bind_mode === 'redirect') {
    await handleRedirectBind(item)
    return
  }

  currentBindItem.value = item
  qrDialogTitle.value = t('member.settings.qr_bind_title', { name: item.title || item.name })
  await generateQrCode()
}

async function handleRedirectBind(item: ThirdPartyBinding) {
  const width = 600
  const height = 560
  const left = Math.max(0, Math.floor((window.screen.width - width) / 2))
  const top = Math.max(0, Math.floor((window.screen.height - height) / 2))
  const popup = window.open(
    'about:blank',
    'third-party-bind',
    `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
  )
  if (!popup) {
    ElMessage.warning(t('auth.login.third_party_popup_blocked'))
    return
  }
  bindPopup.value = popup

  popup.document.open()
  popup.document.write(`<p style="font-family:sans-serif;text-align:center;padding-top:80px">${t('member.settings.bind_redirecting')}</p>`)
  popup.document.close()
  popup.focus()
  try {
    const scene = await authorizeThirdParty({
      platform: item.platform,
      purpose: 'bind',
      render_scene: 'member_bind',
    })
    bindSceneId.value = scene.scene_id
    popup.location.replace(scene.authorize_url)
    popup.focus()
  } catch (error) {
    popup.close()
    bindPopup.value = null
    bindSceneId.value = ''
    ElMessage.error(errorMessage(error, t('member.settings.qr_generate_failed')))
  }
}

function handleAuthMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return
  const data = event.data as { type?: string; scene_id?: string } | null
  if (!data?.type) return

  const fromCurrentPopup = !!bindPopup.value && !bindPopup.value.closed && event.source === bindPopup.value
  const fromCurrentScene = !!bindSceneId.value && data.scene_id === bindSceneId.value
  if (!fromCurrentPopup && !fromCurrentScene) return

  if (data.type === 'third-party-auth-finished') {
    bindPopup.value = null
    bindSceneId.value = ''
    ElMessage.success(t('member.settings.bind_success'))
    void loadThirdPartyList()
    return
  }
  if (data.type === 'third-party-auth-closed') {
    bindPopup.value = null
    bindSceneId.value = ''
  }
}

async function handleUnbind(item: ThirdPartyBinding) {
  try {
    await ElMessageBox.confirm(
      t('member.settings.confirm_unbind', { name: item.title || item.name }),
      t('member.settings.confirm_unbind_title'),
      {
        confirmButtonText: t('member.settings.confirm'),
        cancelButtonText: t('member.settings.cancel'),
        type: 'warning',
      },
    )
  } catch {
    ElMessage.info(t('member.settings.cancel_unbind'))
    return
  }

  try {
    await unbindThirdParty(item.platform)
    ElMessage.success(t('member.settings.unbind_success'))
    await loadThirdPartyList()
  } catch (error) {
    ElMessage.error(errorMessage(error, t('member.settings.unbind_failed')))
  }
}

async function generateQrCode() {
  if (!currentBindItem.value) return

  stopPolling()
  qrDialogVisible.value = true
  qrLoading.value = true
  qrExpired.value = false
  qrSuccess.value = false
  qrCode.value = ''
  qrMessage.value = ''
  qrProgress.value = 0

  try {
    const result = await generateBindQrCode(currentBindItem.value.platform, 'member_bind')
    currentSceneId.value = result.scene_id
    // 后端返回的 qr_code 已是二维码图片地址，无需二次编码
    qrCode.value = result.qr_code
    qrLoading.value = false
    startPolling()
  } catch (error) {
    qrLoading.value = false
    qrExpired.value = true
    qrMessage.value = errorMessage(error, t('member.settings.qr_generate_failed'))
  }
}

function startPolling() {
  stopPolling()
  qrTimer = setInterval(async () => {
    if (!currentSceneId.value) return
    try {
      const result = await checkBindQrStatus(currentSceneId.value)
      if (result.status === 'success') {
        qrSuccess.value = true
        qrProgress.value = 100
        stopPolling()
        await loadThirdPartyList()
      } else if (result.status === 'pending') {
        qrProgress.value = Math.min(qrProgress.value + 10, 90)
      } else if (result.status === 'need_bind') {
        qrExpired.value = true
        qrMessage.value = t('member.settings.need_bind_tip')
        stopPolling()
      } else if (result.status === 'expired' || result.status === 'failed') {
        qrExpired.value = true
        qrMessage.value = result.reason || t('member.settings.qr_expired')
        stopPolling()
      }
    } catch (error) {
      qrExpired.value = true
      qrMessage.value = errorMessage(error, t('member.settings.qr_expired'))
      stopPolling()
    }
  }, 2000)
}

function stopPolling() {
  if (qrTimer) {
    clearInterval(qrTimer)
    qrTimer = null
  }
}

function closeQrDialog() {
  stopPolling()
  qrDialogVisible.value = false
}

onMounted(() => {
  void loadThirdPartyList()
  window.addEventListener('message', handleAuthMessage)
})
onUnmounted(() => {
  stopPolling()
  window.removeEventListener('message', handleAuthMessage)
})
</script>

<style scoped>
.member-third-party {
  padding: 20px;
  color: var(--el-text-color-primary);
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  margin-bottom: 20px;
}

.content-card {
  border: none !important;
  box-shadow: none !important;
  padding: 30px;
  border-radius: 4px;
}

.platform-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.platform-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  flex: none;
}

.platform-detail {
  display: flex;
  align-items: center;
  gap: 8px;
}

.platform-detail .avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
}

.disabled-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.qr-dialog-content {
  text-align: center;
  padding: 20px 0;
}

.qr-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}

.qr-state p {
  margin: 0;
}

.qr-code-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 15px;
}

.qr-code {
  width: 200px;
  height: 200px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 10px;
}

.qr-tip {
  margin: 0;
  font-size: 14px;
}
</style>
