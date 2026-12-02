<template>
  <div class="third-party-callback">
    <div class="callback-card">
      <div v-if="!error" class="callback-loading">
        <div class="loading-spinner" />
        <h2>{{ t('auth.login.third_party.checking') }}</h2>
        <p>{{ t('auth.login.third_party.checking_tip') }}</p>
      </div>
      <div v-else class="callback-error">
        <h2>{{ t('auth.login.third_party.failed') }}</h2>
        <p>{{ error }}</p>
        <el-button type="primary" @click="goHome">
          {{ t('auth.login.third_party.back_home') }}
        </el-button>
        <el-button @click="closeWindow">
          {{ t('auth.login.third_party.close_window') }}
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

import { getThirdPartyStatus } from '~/api/auth'
import { t } from '~/composables/lang'
import { useMemberStore } from '~/stores/member'

const route = useRoute()
const memberStore = useMemberStore()

const error = ref('')
const sceneId = String(route.query.scene || '')
let timer: ReturnType<typeof setTimeout> | null = null
let attempts = 0
const MAX_ATTEMPTS = 180

async function checkStatus() {
  if (!sceneId) {
    error.value = t('auth.login.third_party.invalid_scene')
    return
  }

  try {
    const result = await getThirdPartyStatus(sceneId)
    if (result.status === 'success' && result.login_result) {
      const login = result.login_result
      await memberStore.setToken(
        login.access_token,
        login.refresh_token || '',
        login.permissions || [],
      )
      memberStore.logClose()
      const opener = window.opener
      if (opener && !opener.closed) {
        opener.postMessage({ type: 'third-party-auth-finished' }, window.location.origin)
        window.close()
        return
      }
      await navigateTo('/', { replace: true })
      return
    }

    if (result.status === 'need_bind' && result.ticket) {
      await navigateTo({
        path: '/auth/third-party-bind',
        query: {
          ticket: result.ticket,
          name: result.third_party?.name || '',
          avatar: result.third_party?.avatar || '',
        },
      }, { replace: true })
      return
    }

    if (result.status === 'expired' || result.status === 'failed') {
      error.value = result.reason || t('auth.login.third_party.expired')
      return
    }
  } catch (err) {
    const message = (err as { msg?: string } | null)?.msg
    error.value = message || t('auth.login.third_party.check_failed')
    return
  }

  attempts += 1
  if (attempts >= MAX_ATTEMPTS) {
    error.value = t('auth.login.third_party.expired')
    return
  }
  timer = setTimeout(checkStatus, 1500)
}

async function goHome() {
  await navigateTo('/', { replace: true })
}

function closeWindow() {
  const opener = window.opener
  if (opener && !opener.closed) {
    opener.postMessage({ type: 'third-party-auth-finished' }, window.location.origin)
    window.close()
    return
  }
  void navigateTo('/', { replace: true })
}

onMounted(checkStatus)
onUnmounted(() => {
  if (timer) clearTimeout(timer)
})
</script>

<style scoped>
.third-party-callback {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}

.callback-card {
  width: 100%;
  max-width: 420px;
  padding: 40px;
  text-align: center;
  border-radius: 12px;
  background: var(--el-bg-color-overlay);
}

.loading-spinner {
  width: 36px;
  height: 36px;
  margin: 0 auto 20px;
  border: 3px solid var(--el-border-color-lighter);
  border-top-color: var(--el-color-primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.callback-loading h2,
.callback-error h2 {
  font-size: 18px;
  margin-bottom: 8px;
}

.callback-loading p,
.callback-error p {
  font-size: 14px;
  color: var(--el-text-color-secondary);
  margin-bottom: 20px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
