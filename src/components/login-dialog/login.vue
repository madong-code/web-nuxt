<template>
  <div class="login-container" :class="{ 'dark-mode': isDarkMode }">
    <div class="login-form-container">
      <div class="login-type-tabs">
        <div
          v-for="(item, index) in availableLoginTypes"
          :key="item.type"
          class="login-type-tab"
          :class="{
            'login-type-tab--active': currentLoginType === item.type,
            'login-type-tab--margin': index + 1 !== availableLoginTypes.length,
          }"
          @click="currentLoginType = item.type"
        >
          {{ item.title }}
        </div>
      </div>

      <el-form
        :model="formData"
        ref="formRef"
        :rules="formRules"
        :validate-on-rule-change="false"
        class="login-form"
      >
        <div v-show="currentLoginType === 'username'" class="login-form-section">
          <el-form-item prop="username" class="form-item">
            <div class="input-container">
              <el-input
                v-model="formData.username"
                :placeholder="t('auth.login.username_placeholder')"
                clearable
                :inline-message="true"
                :readonly="isUsernameInputReadonly"
                @click="isUsernameInputReadonly = false"
                @blur="isUsernameInputReadonly = true"
                class="login-input"
              >
                <template #prefix>
                  <Icon
                    icon="ant-design:user-outlined"
                    :color="isDarkMode ? '#ffffff' : '#000000'"
                    class="input-prefix-icon"
                  />
                </template>
              </el-input>
            </div>
          </el-form-item>

          <el-form-item prop="password" class="form-item">
            <div class="input-container">
              <el-input
                v-model="formData.password"
                :placeholder="t('auth.login.password_placeholder')"
                type="password"
                clearable
                show-password
                class="login-input"
              >
                <template #prefix>
                  <Icon
                    icon="ant-design:lock-outlined"
                    :color="isDarkMode ? '#ffffff' : '#000000'"
                    class="input-prefix-icon"
                  />
                </template>
              </el-input>
            </div>
          </el-form-item>
        </div>

        <div v-show="currentLoginType === 'mobile'" class="login-form-section">
          <el-form-item prop="mobile" class="form-item">
            <div class="input-container">
              <el-input
                v-model="formData.mobile"
                :placeholder="t('auth.login.mobile_placeholder')"
                clearable
                class="login-input"
              >
                <template #prefix>
                  <Icon
                    icon="ant-design:phone-outlined"
                    :color="isDarkMode ? '#ffffff' : '#000000'"
                    class="input-prefix-icon"
                  />
                </template>
              </el-input>
            </div>
          </el-form-item>

          <el-form-item prop="mobile_code" class="form-item">
            <div class="input-container">
              <el-input
                v-model="formData.mobile_code"
                :placeholder="t('auth.login.code_placeholder')"
                class="login-input"
              >
                <template #prefix>
                  <Icon
                    icon="ant-design:key-outlined"
                    :color="isDarkMode ? '#ffffff' : '#000000'"
                    class="input-prefix-icon"
                  />
                </template>
                <template #suffix>
                  <sms-code
                    :mobile="formData.mobile"
                    type="login"
                    v-model="formData.mobile_key"
                    @click="handleSendSmsCode"
                    ref="smsCodeRef"
                  />
                </template>
              </el-input>
            </div>
          </el-form-item>
        </div>

        <div class="form-actions">
          <el-button type="primary" link @click="switchToRegister" class="register-link">
            {{ t('auth.login.no_account') }}，{{ t('auth.login.to_register') }}
          </el-button>
          <el-button
            v-if="currentLoginType === 'username'"
            type="primary"
            link
            @click="switchToForgetPassword"
            class="forget-password-link"
          >
            {{ t('auth.login.resetpwd') }}
          </el-button>
        </div>

        <div class="login-button-container">
          <el-button
            type="primary"
            class="login-button"
            size="large"
            @click="handleLoginSubmit"
            :loading="isLoading"
          >
            {{ isLoading ? t('auth.login.logining') : t('auth.login.login') }}
          </el-button>
        </div>

        <div v-if="configStore.login.agreement_show" class="agreement-container">
          <span
            class="iconfont agreement-checkbox"
            :class="isAgreeProtocol ? 'icon-xuanze1' : 'icon-checkbox_nol'"
            @click="isAgreeProtocol = !isAgreeProtocol"
          />
          {{ t('agree_tips') }}
          <NuxtLink :to="protocolUrls.serviceUrl" target="_blank">
            <span class="agreement-link">{{ t('auth.register.user_agreement') }}</span>
          </NuxtLink>
          {{ t('and') }}
          <NuxtLink :to="protocolUrls.privacyUrl" target="_blank">
            <span class="agreement-link">{{ t('auth.register.privacy_agreement') }}</span>
          </NuxtLink>
        </div>
      </el-form>

      <div v-if="providers.length" class="third-party-login">
        <div class="third-party-divider">
          <span>{{ t('auth.login.third_party_other') }}</span>
        </div>
        <ProviderButtons
          :items="providers"
          :authorizing="authorizing"
          :not-configured-tip="t('auth.login.third_party_not_configured')"
          @select="handleThirdPartyLogin"
        />
        <p class="third-party-tip">{{ t('auth.login.third_party_tip') }}</p>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FormInstance } from 'element-plus'

import {
  authenticateUser,
  authenticateWithMobile,
  authorizeThirdParty,
  getThirdPartyProviders,
} from '~/api/auth'
import type { ThirdPartyProvider } from '~/api/auth/types'
import { Icon } from '~/components/icon'
import ProviderButtons from '~/components/third-party/provider-buttons.vue'
import { t } from '~/composables/lang'
import useConfigStore from '~/stores/config'
import { useMemberStore } from '~/stores/member'
import validate from '~/utils/validate'

const memberStore = useMemberStore()
const configStore = useConfigStore()

const isDarkMode = computed(() => {
  const root = document.querySelector('html')
  return root?.classList.contains('dark') || false
})

const protocolUrls = computed(() => {
  const basePath = location.pathname.includes('web') ? '/web/auth/agreement' : '/auth/agreement'
  return {
    serviceUrl: `${basePath}?key=service`,
    privacyUrl: `${basePath}?key=privacy`,
  }
}) as any

const isLoading = ref(false)
const isAgreeProtocol = ref(false)
const isUsernameInputReadonly = ref(true)
const authorizing = ref('')
const providers = ref<ThirdPartyProvider[]>([])

/** 展示规则与图标/标题/颜色均由后台接口下发，前端只做通用渲染 */
const formData = reactive({
  username: '',
  password: '',
  mobile: '',
  mobile_code: '',
  mobile_key: '',
})

const formRef = ref<FormInstance>()
const smsCodeRef = ref<AnyObject | null>(null)

const currentLoginType = ref('')

const availableLoginTypes = computed(() => {
  const types = []
  if (configStore.login.is_username) {
    types.push({ type: 'username', title: t('auth.login.username_login') })
  }
  if (configStore.login.is_mobile) {
    types.push({ type: 'mobile', title: t('auth.login.mobile_login') })
  }
  currentLoginType.value = types[0] ? types[0].type : ''
  return types
})

const formRules = computed(() => ({
  username: {
    required: currentLoginType.value === 'username',
    message: t('auth.login.username_placeholder'),
    trigger: ['blur', 'change'],
  },
  password: {
    required: currentLoginType.value === 'username',
    message: t('auth.login.password_placeholder'),
    trigger: ['blur', 'change'],
  },
  mobile: [
    {
      required: currentLoginType.value === 'mobile',
      message: t('auth.login.mobile_placeholder'),
      trigger: ['blur', 'change'],
    },
    {
      validator(rule: any, value: string, callback: any) {
        if (currentLoginType.value !== 'mobile') return true
        return validate.mobile(value)
      },
      message: t('auth.login.mobile_error'),
      trigger: ['blur'],
    },
  ],
  mobile_code: {
    required: currentLoginType.value === 'mobile',
    message: t('auth.login.code_placeholder'),
    trigger: ['change'],
  },
}))

configStore.getWebGroupConfigs()

async function loadProviders() {
  try {
    providers.value = await getThirdPartyProviders('web_login')
  } catch {
    providers.value = []
  }
}

async function handleThirdPartyLogin(provider: ThirdPartyProvider) {
  if (authorizing.value) return
  if (provider.available === 0) {
    ElMessage.warning(t('auth.login.third_party_not_configured'))
    return
  }

  // 同步阶段打开居中弹窗，避免异步请求后被浏览器拦截
  const width = 600
  const height = 560
  const left = Math.max(0, Math.floor((window.screen.width - width) / 2))
  const top = Math.max(0, Math.floor((window.screen.height - height) / 2))
  const features = `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  const popup = window.open('about:blank', 'third-party-login', features)
  if (!popup) {
    ElMessage.warning(t('auth.login.third_party_popup_blocked'))
    return
  }

  authorizing.value = provider.type
  popup.focus()
  try {
    const scene = await authorizeThirdParty({
      platform: provider.platform,
      purpose: 'login',
      render_scene: 'web_login',
    })
    popup.location.href = scene.authorize_url
  } catch (error: any) {
    popup.close()
    ElMessage.error(error?.msg || t('auth.login.third_party_failed'))
  } finally {
    authorizing.value = ''
  }
}

const handleLoginSubmit = async () => {
  const isValid = await formRef.value?.validate()
  if (!isValid) return

  if (configStore.login.agreement_show && !isAgreeProtocol.value) {
    ElMessage.error(t('auth.login.is_agree_tips'))
    return
  }
  if (isLoading.value) return
  isLoading.value = true

  try {
    const loginMethod = currentLoginType.value === 'username' ? authenticateUser : authenticateWithMobile
    const data = await loginMethod(formData) as any
    await memberStore.setToken(
      data?.access_token || '',
      data?.refresh_token || '',
      data?.permissions || [],
    )
    memberStore.logClose()
  } catch {
    // 请求层已统一提示错误
  } finally {
    isLoading.value = false
  }
}

const handleSendSmsCode = async () => {
  const isValid = await formRef.value?.validateField('mobile')
  if (isValid) {
    smsCodeRef.value?.send()
  }
}

const emit = defineEmits(['typeChange'])
const switchToRegister = () => emit('typeChange', 'register')
const switchToForgetPassword = () => emit('typeChange', 'forget-password')

function handleThirdPartyMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return
  if (event.data?.type === 'third-party-auth-finished') {
    window.location.reload()
  }
}

onMounted(() => {
  loadProviders()
  window.addEventListener('message', handleThirdPartyMessage)
})

onUnmounted(() => {
  window.removeEventListener('message', handleThirdPartyMessage)
})
</script>

<style lang="scss" scoped>
.login-container {
  position: relative;
  width: 100%;

  &.dark-mode {
    background: var(--el-bg-color);
    color: var(--el-text-color-primary);
  }
}

.login-form-container {
  background: var(--el-bg-color);
  width: 100%;
  padding: 60px 30px;
  border-radius: var(--rounded-big);
}

.login-type-tabs {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin-bottom: 30px;
}

.login-type-tab {
  font-size: 18px;
  cursor: pointer;
  color: var(--el-text-color-secondary);
  line-height: 24px;
  font-family: 'OppoSans-R';

  &--active {
    color: var(--el-text-color-primary);
    font-weight: 600;
  }

  &--margin {
    margin-right: 70px;
  }
}

.login-form {
  width: 100%;
}

.form-item {
  margin-bottom: 20px;
}

.input-container {
  flex: 1;
  height: 50px;
  border: 1px solid var(--el-border-color);
  border-radius: 8px;
  display: flex;
  align-items: center;
  background: var(--el-bg-color);
}

.login-input {
  width: 100%;
  border: none;

  :deep(.el-input__wrapper) {
    box-shadow: none;
    background: transparent;

    .el-input__inner {
      color: var(--el-text-color-primary);

      &::placeholder {
        color: var(--el-text-color-placeholder);
      }
    }
  }
}

.input-prefix-icon {
  margin-right: 14px;
}

.form-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 10px;
}

.register-link,
.forget-password-link {
  font-size: 12px;
}

.login-button-container {
  margin-top: 20px;
}

.login-button {
  width: 100%;
  height: 50px;
  border-radius: 8px;
  font-family: 'OppoSans-M';
}

.agreement-container {
  font-size: 12px;
  line-height: 24px;
  display: flex;
  align-items: center;
  width: 100%;
  margin-top: 20px;
  color: var(--el-text-color-secondary);
}

.agreement-checkbox {
  color: var(--el-color-primary);
  margin-right: 5px;
  cursor: pointer;
}

.agreement-link {
  color: var(--el-color-primary);
  margin: 0 4px;

  &:hover {
    color: var(--el-color-primary-light-3);
  }
}

.third-party-login {
  margin-top: 24px;
}

.third-party-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--el-text-color-secondary);
  font-size: 12px;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--el-border-color-lighter);
  }
}

.third-party-login :deep(.provider-buttons) {
  margin-top: 18px;
}

.third-party-tip {
  margin: 12px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
