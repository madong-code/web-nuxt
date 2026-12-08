/**
 * 认证模块 API
 *
 * 对应后端：auth/AuthController, auth/ThirdPartyAuthController, auth/WechatController
 */
import request from '~/api/request'
import type {
    LoginData,
    LoginResponse,
    RegisterData,
    BindMobileData,
    ThirdPartyBinding,
    ThirdPartyLoginResult,
    ThirdPartyProvider,
    ThirdPartyScene,
    ThirdPartySceneStatus,
    ThirdPartyRelayResult,
    QrCodeLoginInfo,
    WechatJssdkConfig,
} from './types'

/**
 * 用户登录认证
 */
export function authenticateUser(data: LoginData): Promise<LoginResponse> {
    return request.post('/auth/login', data)
}

/**
 * 手机验证码登录
 */
export function authenticateWithMobile(data: {
    mobile: string
    code: string
    key: string
}): Promise<LoginResponse> {
    return request.post('/auth/login/mobile', data)
}

/**
 * 用户退出登录
 */
export function logoutUser(): Promise<boolean> {
    return request.post('/auth/logout')
}

/**
 * 用户注册
 */
export function registerUser(data: RegisterData): Promise<LoginResponse> {
    const url = data.pid ? `/auth/register?pid=${data.pid}` : '/auth/register'
    return request.post(url, data)
}

/**
 * 手机号注册
 */
export function registerWithMobile(data: {
    mobile: string
    code: string
    key: string
    pid?: string
}): Promise<LoginResponse> {
    const url = data.pid ? `/auth/register/mobile?pid=${data.pid}` : '/auth/register/mobile'
    return request.post(url, data)
}

/**
 * 微信公众号网页授权登录（微信浏览器内）
 */
export function authenticateWithWechat(data: {
    code: string
    encrypted_data?: string
    iv?: string
}): Promise<ThirdPartyLoginResult> {
    return request.post('/auth/wechat', data)
}

/**
 * 微信小程序登录（仅后端 API，小程序端调用）
 */
export function authenticateWithWeapp(data: {
    code: string
    encrypted_data?: string
    iv?: string
}): Promise<ThirdPartyLoginResult> {
    return request.post('/auth/weapp', data)
}

/**
 * 绑定手机号
 */
export function bindMobile(data: BindMobileData): Promise<LoginResponse> {
    const url = data.pid ? `/auth/bind?pid=${data.pid}` : '/auth/bind'
    return request.post(url, data)
}

/**
 * 生成微信扫码登录二维码
 */
export function generateWechatQrCode(): Promise<QrCodeLoginInfo> {
    return request.post('/auth/wechat/scan')
}

/**
 * 检查微信扫码状态
 */
export function checkWechatScanStatus(data: {
    scene_id: string
}): Promise<ThirdPartySceneStatus> {
    return request.get('/auth/wechat/scan/status', data)
}

/**
 * 检查微信登录可用性
 */
export function checkWechatAvailability(): Promise<{
    wechat_enabled: boolean
    weapp_enabled: boolean
}> {
    return request.get('/auth/wechat/availability')
}

/**
 * 获取前台可用第三方登录平台（不含密钥）
 */
export function getThirdPartyProviders(renderScene = 'web_login'): Promise<ThirdPartyProvider[]> {
    return request.get('/auth/third-party/providers', { render_scene: renderScene })
}

/**
 * 第三方新用户注册验证方式
 */
export function getThirdPartyRegistrationConfig(): Promise<{ verify_method: 'email' | 'mobile' }> {
    return request.get('/auth/third-party/registration-config')
}

/**
 * 发起第三方授权（登录或绑定）
 */
export function authorizeThirdParty(data: {
    platform: number
    purpose: 'login' | 'bind'
    render_scene?: string
}): Promise<ThirdPartyScene> {
    return request.post('/auth/third-party/authorize', data)
}

/**
 * 前端转交第三方回调（多租户：回调落到租户前端，再由前端带 X-Tenant-Id 转交后端）
 */
export function relayThirdPartyCallback(data: {
    code: string
    state: string
}): Promise<ThirdPartyRelayResult> {
    return request.post('/auth/third-party/callback', data)
}

/**
 * 查询第三方授权状态
 */
export function getThirdPartyStatus(sceneId: string): Promise<ThirdPartySceneStatus> {
    return request.get('/auth/third-party/status', { scene_id: sceneId })
}

/**
 * 凭一次性票据绑定第三方账号（需已登录）
 */
export function bindThirdPartyTicket(ticket: string): Promise<LoginResponse> {
    return request.post('/auth/third-party/bind-ticket', { ticket })
}

/**
 * 新用户通过邮箱验证码注册并绑定第三方账号
 */
export function registerThirdPartyWithEmail(data: {
    ticket: string
    email: string
    code: string
}): Promise<LoginResponse> {
    return request.post('/auth/third-party/register-email', data)
}

/**
 * 第三方注册绑定场景发送短信验证码
 */
export function sendThirdPartyMobileCode(data: {
    ticket: string
    mobile: string
}): Promise<boolean> {
    return request.post('/auth/third-party/send-mobile-code', data)
}

/**
 * 新用户通过手机号验证码注册并绑定第三方账号
 */
export function registerThirdPartyWithMobile(data: {
    ticket: string
    mobile: string
    code: string
}): Promise<LoginResponse> {
    return request.post('/auth/third-party/register-mobile', data)
}

/**
 * 获取第三方绑定列表
 */
export function getThirdPartyList(renderScene = 'member_bind'): Promise<ThirdPartyBinding[]> {
    return request.get('/auth/third-party/list', { render_scene: renderScene })
}

/**
 * 解绑第三方账号
 */
export function unbindThirdParty(platform: number): Promise<boolean> {
    return request.delete(`/auth/third-party/unbind/${platform}`)
}

/**
 * 生成第三方绑定二维码
 */
export function generateBindQrCode(
    platform: number,
    renderScene = 'member_bind',
): Promise<ThirdPartyScene> {
    return request.post('/auth/third-party/qr-code', { platform, render_scene: renderScene })
}

/**
 * 检查绑定二维码状态
 */
export function checkBindQrStatus(sceneId: string): Promise<ThirdPartySceneStatus> {
    return request.get('/auth/third-party/qr-status', { scene_id: sceneId })
}

/**
 * 验证邮箱（第一步：验证邮箱和验证码）
 */
export function verifyEmail(data: {
    email: string
    code: string
}): Promise<boolean> {
    return request.post('/auth/verify-email', data)
}

/**
 * 发送邮箱验证码
 *
 * 首次发送必须携带图形验证码；10 分钟窗口内重发可免图形验证（仅传 email）
 */
export function sendEmailCode(data: {
    email: string
    captcha_key?: string
    captcha_code?: string
    purpose?: 'register' | 'reset_password' | 'third_party_register' | 'update_email'
    ticket?: string
}): Promise<boolean> {
    return request.post('/auth/send-email-code', data)
}

/**
 * 忘记密码 - 重置密码（第二步：设置新密码）
 */
export function forgetPassword(data: {
    email: string
    code: string
    new_password: string
    confirm_password: string
}): Promise<boolean> {
    return request.post('/auth/forget-password', data)
}

/**
 * 刷新 Token
 */
export function refreshToken(refresh_token: string): Promise<{
    code: number
    msg: string
    data?: {
        access_token: string
        refresh_token: string
    }
}> {
    return request.post('/auth/refresh', { refresh_token }, {
        // 不带 token 请求，避免 401 循环
        headers: {},
    })
}

/**
 * 获取微信 JSSDK 配置
 */
export function getWechatJssdkConfig(url: string): Promise<WechatJssdkConfig> {
    return request.get('/wechat/jssdk-config', { url })
}
