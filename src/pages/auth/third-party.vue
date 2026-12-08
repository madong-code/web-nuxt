<template>
  <div class="third-party-callback">
    <div class="callback-card">
      <div v-if="!error" class="callback-loading">
        <div class="loading-spinner" />
        <h2>{{ retrying ? t('auth.login.third_party.reauthorizing') : t('auth.login.third_party.checking') }}</h2>
        <p>{{ retrying ? t('auth.login.third_party.reauthorizing_tip') : t('auth.login.third_party.checking_tip') }}</p>
      </div>
      <div v-else class="callback-error">
        <h2>{{ bindMode ? t('auth.login.third_party.failed_bind') : t('auth.login.third_party.failed') }}</h2>
        <p>{{ error }}</p>
        <el-button v-if="retryable" type="primary" @click="retryBind">
          {{ t('auth.login.third_party.retry_bind') }}
        </el-button>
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

import { authorizeThirdParty, getThirdPartyStatus, relayThirdPartyCallback } from '~/api/auth'
import { t } from '~/composables/lang'
import { useMemberStore } from '~/stores/member'

const route = useRoute()
const memberStore = useMemberStore()

const error = ref('')
const sceneId = ref(String(route.query.scene || ''))
const bindMode = ref(String(route.query.purpose || '') === 'bind')
const bindPlatform = ref(Number(route.query.platform || 0))
let renderScene = String(route.query.render_scene || '')
const retrying = ref(false)
const retryable = ref(false)
let retried = false
let timer: ReturnType<typeof setTimeout> | null = null
let attempts = 0
const MAX_ATTEMPTS = 180

async function retryBind() {
  if (retrying.value || !bindPlatform.value) return
  retrying.value = true
  retryable.value = false
  error.value = ''
  if (timer) clearTimeout(timer)
  try {
    const scene = await authorizeThirdParty({
      platform: bindPlatform.value,
      purpose: 'bind',
      render_scene: renderScene || 'member_bind',
    })
    window.location.replace(scene.authorize_url)
  } catch (err) {
    retrying.value = false
    const message = (err as { msg?: string } | null)?.msg
    error.value = message || t('auth.login.third_party.check_failed')
    retryable.value = true
  }
}

async function checkStatus() {
  if (!sceneId.value) {
    error.value = t('auth.login.third_party.invalid_scene')
    return
  }

  try {
    const result = await getThirdPartyStatus(sceneId.value)
    if (result.purpose === 'bind') {
      bindMode.value = true
      bindPlatform.value = Number(result.platform || bindPlatform.value)
    }
    if (result.status === 'success') {
      if (result.purpose === 'bind') bindMode.value = true
      if (bindMode.value) {
        // 会员中心主动绑定成功后后端不签发新登录结果，直接通知父页面刷新绑定列表
        if (result.login_result) {
          const login = result.login_result
          await memberStore.setToken(
            login.access_token,
            login.refresh_token || '',
            login.permissions || [],
          )
          memberStore.logClose()
        }
        const opener = window.opener
        if (opener && !opener.closed) {
          opener.postMessage({ type: 'third-party-auth-finished', scene_id: sceneId.value }, window.location.origin)
          window.close()
          return
        }
        await navigateTo('/member/third-party', { replace: true })
        return
      }

      if (!result.login_result) {
        error.value = t('auth.login.third_party.check_failed')
        return
      }
      const login = result.login_result
      await memberStore.setToken(
        login.access_token,
        login.refresh_token || '',
        login.permissions || [],
      )
      memberStore.logClose()
      const opener = window.opener
      if (opener && !opener.closed) {
        opener.postMessage({ type: 'third-party-auth-finished', scene_id: sceneId.value }, window.location.origin)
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
          scene: sceneId.value,
          name: result.third_party?.name || '',
          avatar: result.third_party?.avatar || '',
        },
      }, { replace: true })
      return
    }

    if (result.status === 'expired') {
      if (bindMode.value && bindPlatform.value && !retried) {
        retried = true
        await retryBind()
        return
      }
      error.value = bindMode.value
        ? t('auth.login.third_party.expired_bind')
        : t('auth.login.third_party.expired')
      return
    }

    if (result.status === 'failed') {
      error.value = bindMode.value
        ? (result.reason || t('auth.login.third_party.failed_bind'))
        : (result.reason || t('auth.login.third_party.check_failed'))
      retryable.value = bindMode.value && !!bindPlatform.value
      return
    }
  } catch (err) {
    const message = (err as { msg?: string } | null)?.msg
    error.value = message || t('auth.login.third_party.check_failed')
    retryable.value = bindMode.value && !!bindPlatform.value
    return
  }

  attempts += 1
  if (attempts >= MAX_ATTEMPTS) {
    if (bindMode.value && bindPlatform.value && !retried) {
      retried = true
      await retryBind()
      return
    }
    error.value = bindMode.value
      ? t('auth.login.third_party.expired_bind')
      : t('auth.login.third_party.expired')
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
    // 失败/手动关闭只通知父页面关闭窗口，不能当作授权成功
    opener.postMessage({ type: 'third-party-auth-closed' }, window.location.origin)
    window.close()
    return
  }
  void navigateTo('/', { replace: true })
}

/**
 * 第三方回调落到租户前端地址时，URL 带的是 code/state（不带 X-Tenant-Id）。
 * 先转交后端换取 scene 状态；转交成功后用返回的 scene 继续既有轮询。
 */
async function relayThenCheck() {
  const code = String(route.query.code || '')
  const state = String(route.query.state || route.query.scene || '')

  if (code && state) {
    try {
      const result = await relayThirdPartyCallback({ code, state })
      const target = new URL(result.redirect_url, window.location.origin)
      sceneId.value = target.searchParams.get('scene') || state
      if (target.searchParams.get('purpose')) bindMode.value = target.searchParams.get('purpose') === 'bind'
      if (target.searchParams.get('platform')) bindPlatform.value = Number(target.searchParams.get('platform'))
      if (target.searchParams.get('render_scene')) renderScene = target.searchParams.get('render_scene') || ''
      await navigateTo({ path: route.path, query: Object.fromEntries(target.searchParams) }, { replace: true })
    } catch (err) {
      const message = (err as { msg?: string } | null)?.msg
      error.value = message || t('auth.login.third_party.check_failed')
      return
    }
  }

  await checkStatus()
}

onMounted(() => {
  // 回调窗口会继承父窗口持久化的登录弹窗状态，先关闭避免遮挡回调结果
  memberStore.logClose()
  void relayThenCheck()
})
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
