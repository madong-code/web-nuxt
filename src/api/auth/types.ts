/**
 * 认证模块相关类型定义
 */

/** 登录数据 */
export interface LoginData {
    username?: string
    password?: string
    phone?: string
    verify_code?: string
    pid?: string
}

/** 登录响应 */
export interface LoginResponse {
    access_token: string
    refresh_token: string
    expires_in?: number
    user_info?: UserInfo
    /** 登录时下发的权限码列表 */
    permissions?: string[]
}

/** 注册数据 */
export interface RegisterData {
    username?: string
    password?: string
    email?: string
    email_code?: string
    mobile?: string
    phone?: string
    verify_code?: string
    captcha_key?: string
    captcha_code?: string
    pid?: string
}

/** 绑定手机号数据 */
export interface BindMobileData {
    mobile: string
    code: string
    pid?: string
}

/** 用户信息 */
export interface UserInfo {
    id: number | string
    username: string
    nickname?: string
    avatar?: string
    phone?: string
    email?: string
    token?: string
    /** 权限码列表 */
    permissions?: string[]
}

/** 登录配置 */
export interface LoginConfig {
    enable_username_login: boolean
    enable_mobile_login: boolean
    enable_wechat_login: boolean
    enable_weapp_login: boolean
    enable_register: boolean
}

/** 第三方授权场景状态（与后端统一） */
export enum ScanStatus {
    PENDING = 'pending',
    SUCCESS = 'success',
    NEED_BIND = 'need_bind',
    EXPIRED = 'expired',
    FAILED = 'failed'
}

/** 第三方平台类型（与后端 ThirdPartyPlatform 一致） */
export enum ThirdPartyPlatform {
    QQ = 1,
    WECHAT = 2,
    WEIBO = 3,
    DOUYIN = 4,
    WECHAT_OA = 5,
    WEAPP = 6,
    GITEE = 7,
    GITHUB = 8
}

/** 前台可展示的第三方登录平台（不含密钥） */
export interface ThirdPartyProvider {
    platform: number
    name: string
    type: string
    /** 后台配置的展示标题 */
    title?: string
    /** Iconify 图标名 */
    icon?: string
    /** 按钮颜色 */
    color?: string
    /** 排序值 */
    sort?: number
    /** 0=隐藏，1=展示，2=仅微信浏览器 */
    web_display?: 0 | 1 | 2
    /** 后端按当前访问环境计算出的 Web 展示结果 */
    web_visible?: 0 | 1
    /** 后台是否启用该平台 */
    enabled?: number
    /** 是否已配置 AppID/Secret */
    configured?: number
    /** 是否可用于发起授权 */
    available?: number
}

/** 发起授权返回的 scene 与授权地址 */
export interface ThirdPartyScene {
    scene_id: string
    authorize_url: string
    /** 二维码图片地址（可直接使用，不需要二次编码） */
    qr_code: string
    expires_in: number
}

/** 前端转交第三方回调（多租户：走 request 自动注入 X-Tenant-Id） */
export interface ThirdPartyRelayResult {
    redirect_url: string
}

/** 第三方账号资料（未绑定时用于提示） */
export interface ThirdPartyAccount {
    platform: number
    name: string
    avatar: string
    openid: string
}

/** 查询授权状态返回 */
export interface ThirdPartySceneStatus {
    scene_id: string
    status: ScanStatus | string
    platform: number
    purpose: 'login' | 'bind' | string
    login_result?: LoginResponse
    ticket?: string
    third_party?: ThirdPartyAccount
    reason?: string
}

/** 直接登录接口（公众号 / 小程序）的统一返回 */
export interface ThirdPartyLoginResult {
    status: ScanStatus | string
    login_result?: LoginResponse
    ticket?: string
    third_party?: ThirdPartyAccount
    reason?: string
}

/** 一次性绑定票据资料 */
export interface ThirdPartyTicket {
    ticket: string
    platform?: number
    third_party?: ThirdPartyAccount
}

/** 第三方绑定信息 */
export interface ThirdPartyBinding {
    type: string
    name: string
    title?: string
    icon?: string
    color?: string
    sort?: number
    web_display?: 0 | 1 | 2
    web_visible?: 0 | 1
  platform: number
  /** 绑定方式：qr=扫码绑定，redirect=OAuth 跳转绑定 */
  bind_mode?: 'qr' | 'redirect'
  enabled: 0 | 1
  binded: boolean
    info?: {
        account: string
        avatar: string
        gender: number
        openid: string
    }
    bind_time?: string
}

/** 扫码登录信息（兼容旧调用） */
export type QrCodeLoginInfo = ThirdPartyScene

/** 微信 JSSDK 配置 */
export interface WechatJssdkConfig {
    app_id: string
    timestamp: number
    nonce_str: string
    signature: string
}
