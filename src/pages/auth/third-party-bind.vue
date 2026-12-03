<template>
  <div class="third-party-bind">
    <div class="bind-card">
      <h2>{{ t('auth.login.third_party.bind_title') }}</h2>
      <p class="bind-description">{{ bindDescription }}</p>

      <div v-if="thirdPartyName" class="third-party-account">
        <img v-if="avatar" :src="avatar" alt="" class="account-avatar">
        <span>{{ thirdPartyName }}</span>
      </div>

      <div v-if="!ticket" class="bind-error">
        {{ t('auth.login.third_party.invalid_ticket') }}
      </div>

      <div v-if="!memberStore.token && ticket" class="register-section">
        <div class="section-title">{{ t('auth.login.third_party.new_user_title') }}</div>

        <template v-if="verifyMethod === 'email'">
          <div class="register-field">
            <el-input
              v-model="registerForm.email"
              :placeholder="t('auth.login.third_party.email_placeholder')"
              @keyup.enter="handleSendCode"
            />
          </div>

        </template>

        <template v-else>
          <div class="register-field">
            <el-input
              v-model="registerForm.mobile"
              :placeholder="t('auth.login.third_party.mobile_placeholder')"
              @keyup.enter="handleSendCode"
            />
          </div>
        </template>

        <div class="register-field register-row">
          <el-input
            v-model="registerForm.code"
            :placeholder="verifyMethod === 'email'
              ? t('auth.login.third_party.email_code_placeholder')
              : t('auth.login.third_party.mobile_code_placeholder')"
            @keyup.enter="doRegisterAndBind"
          />
          <el-button
            type="primary"
            :disabled="emailCodeCountdown > 0"
            @click="handleSendCode"
          >
            {{ emailCodeCountdown > 0
              ? `${emailCodeCountdown}s`
              : t('auth.login.third_party.send_code') }}
          </el-button>
        </div>

        <el-button
          type="primary"
          class="register-submit"
          :loading="registering"
          :disabled="!ticket || !registerForm.code || !accountValue"
          @click="doRegisterAndBind"
        >
          {{ t('auth.login.third_party.register_and_bind') }}
        </el-button>
      </div>

      <div class="bind-actions">
        <el-button
          v-if="!memberStore.token"
          type="primary"
          :disabled="!ticket"
          @click="openLogin"
        >
          {{ t('auth.login.third_party.login_and_bind') }}
        </el-button>
        <el-button
          v-else
          type="primary"
          :loading="binding"
          :disabled="!ticket"
          @click="doBind"
        >
          {{ t('auth.login.third_party.confirm_bind') }}
        </el-button>
        <el-button @click="goHome">{{ t('auth.login.third_party.back_home') }}</el-button>
        <el-button @click="closeWindow">{{ t('auth.login.third_party.close_window') }}</el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'

import {
  bindThirdPartyTicket,
  getThirdPartyRegistrationConfig,
  registerThirdPartyWithEmail,
  registerThirdPartyWithMobile,
  sendEmailCode,
  sendThirdPartyMobileCode,
} from '~/api/auth'
import { t } from '~/composables/lang'
import { useMemberStore } from '~/stores/member'
import validate from '~/utils/validate'

type ThirdPartyAuthResult = Awaited<ReturnType<typeof bindThirdPartyTicket>>

const route = useRoute()
const memberStore = useMemberStore()

const ticket = String(route.query.ticket || '')
const thirdPartyName = String(route.query.name || '')
const avatar = String(route.query.avatar || '')
const binding = ref(false)
const registering = ref(false)
const pendingAutoBind = ref(false)
const emailCodeCountdown = ref(0)
const verifyMethod = ref<'email' | 'mobile'>('email')
let emailCodeTimer: ReturnType<typeof setInterval> | null = null

const registerForm = reactive({
  email: '',
  mobile: '',
  code: '',
})
const accountValue = computed(() =>
  verifyMethod.value === 'email' ? registerForm.email : registerForm.mobile,
)
const bindDescription = computed(() => t(verifyMethod.value === 'email'
  ? 'auth.login.third_party.bind_description'
  : 'auth.login.third_party.bind_description_mobile'))
function openLogin() {
  pendingAutoBind.value = true
  memberStore.logOpen()
}

async function finishAuth(result: ThirdPartyAuthResult, message: string) {
  await memberStore.setToken(
    result.access_token,
    result.refresh_token || '',
    result.permissions || [],
  )
  memberStore.logClose()
  ElMessage.success(message)
  const opener = window.opener
  if (opener && !opener.closed) {
    opener.postMessage({
      type: 'third-party-auth-finished',
      scene_id: String(route.query.scene || ''),
    }, window.location.origin)
    window.close()
    return
  }
  await navigateTo('/', { replace: true })
}

function startEmailCodeCountdown() {
  emailCodeCountdown.value = 60
  if (emailCodeTimer) clearInterval(emailCodeTimer)
  emailCodeTimer = setInterval(() => {
    emailCodeCountdown.value--
    if (emailCodeCountdown.value <= 0 && emailCodeTimer) {
      clearInterval(emailCodeTimer)
      emailCodeTimer = null
    }
  }, 1000)
}

async function handleSendCode() {
  if (verifyMethod.value === 'email' && !validate.email(registerForm.email)) {
    ElMessage.error(t('auth.login.third_party.email_invalid'))
    return
  }
  if (verifyMethod.value === 'mobile' && !validate.mobile(registerForm.mobile)) {
    ElMessage.error(t('auth.login.third_party.mobile_invalid'))
    return
  }

  try {
    if (verifyMethod.value === 'email') {
      await sendEmailCode({
        email: registerForm.email,
        purpose: 'third_party_register',
        ticket,
      })
    } else {
      await sendThirdPartyMobileCode({
        ticket,
        mobile: registerForm.mobile,
      })
    }
    ElMessage.success(t('auth.login.third_party.code_sent'))
    startEmailCodeCountdown()
  } catch (error) {
    const message = (error as { msg?: string } | null)?.msg
    ElMessage.error(message || t('auth.login.third_party.code_send_failed'))
  }
}

async function doRegisterAndBind() {
  if (!ticket || registering.value) return
  if (verifyMethod.value === 'email' && !validate.email(registerForm.email)) {
    ElMessage.error(t('auth.login.third_party.email_invalid'))
    return
  }
  if (verifyMethod.value === 'mobile' && !validate.mobile(registerForm.mobile)) {
    ElMessage.error(t('auth.login.third_party.mobile_invalid'))
    return
  }
  if (!registerForm.code) {
    ElMessage.error(verifyMethod.value === 'email'
      ? t('auth.login.third_party.email_code_required')
      : t('auth.login.third_party.mobile_code_required'))
    return
  }
  registering.value = true
  try {
    const result = verifyMethod.value === 'email'
      ? await registerThirdPartyWithEmail({
        ticket,
        email: registerForm.email,
        code: registerForm.code,
      })
      : await registerThirdPartyWithMobile({
        ticket,
        mobile: registerForm.mobile,
        code: registerForm.code,
      })
    await finishAuth(result, t('auth.login.third_party.bind_success'))
  } catch (error) {
    const message = (error as { msg?: string } | null)?.msg
    ElMessage.error(message || t('auth.login.third_party.bind_failed'))
  } finally {
    registering.value = false
  }
}

async function doBind() {
  if (!ticket || binding.value) return
  binding.value = true
  try {
    const result = await bindThirdPartyTicket(ticket)
    await finishAuth(result, t('auth.login.third_party.bind_success'))
  } catch (error) {
    const message = (error as { msg?: string } | null)?.msg
    ElMessage.error(message || t('auth.login.third_party.bind_failed'))
  } finally {
    binding.value = false
  }
}

watch(
  () => memberStore.token,
  async (token) => {
    if (token && pendingAutoBind.value) {
      pendingAutoBind.value = false
      await doBind()
    }
  },
)

async function goHome() {
  await navigateTo('/', { replace: true })
}

function closeWindow() {
  const opener = window.opener
  if (opener && !opener.closed) {
    // 用户主动关闭不代表绑定成功
    opener.postMessage({ type: 'third-party-auth-closed' }, window.location.origin)
    window.close()
    return
  }
  void navigateTo('/', { replace: true })
}

async function loadRegistrationConfig() {
  try {
    const config = await getThirdPartyRegistrationConfig()
    verifyMethod.value = config.verify_method === 'mobile' ? 'mobile' : 'email'
  } catch {
    verifyMethod.value = 'email'
  }
}

onMounted(() => {
  // 该页面自带登录/注册操作，关闭可能从其他页面残留的全局登录弹窗
  memberStore.logClose()
  if (!ticket) {
    ElMessage.error(t('auth.login.third_party.invalid_ticket'))
  }
  void loadRegistrationConfig()
})

onUnmounted(() => {
  if (emailCodeTimer) clearInterval(emailCodeTimer)
})
</script>

<style scoped>
.third-party-bind {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}

.bind-card {
  width: 100%;
  max-width: 460px;
  padding: 40px;
  text-align: center;
  border-radius: 12px;
  background: var(--el-bg-color-overlay);
}

.bind-card h2 {
  font-size: 20px;
  margin-bottom: 12px;
}

.bind-description {
  font-size: 14px;
  color: var(--el-text-color-secondary);
  margin-bottom: 24px;
}

.third-party-account {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 16px;
  margin-bottom: 20px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
}

.account-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

.bind-error {
  color: var(--el-color-danger);
  margin-bottom: 16px;
}

.register-section {
  padding: 20px;
  margin-bottom: 24px;
  text-align: left;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 16px;
  color: var(--el-text-color-primary);
}

.register-field {
  margin-bottom: 12px;
}

.register-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.register-row :deep(.el-input) {
  flex: 1;
}

.register-submit {
  width: 100%;
  margin-top: 4px;
}

.bind-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}
</style>
