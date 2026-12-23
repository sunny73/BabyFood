// 宝宝辅食记 —— 记录每天吃了什么，按月龄给出辅食建议。
try {
    require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

const { cloud } = require('./utils/cloud');
const demo = require('./utils/demo');

App({
    globalData: {
        appName: '宝宝辅食记',
        family: null,
        babies: [],
    },

    onShow(options) {
        // 演示模式：不走登录回调，避免预览环境里 SDK 报错
        if (demo.DEMO_MODE) return;
        // WorkBuddy 账号登录返回时由 SDK 接管回调；页面用 authReady 等待它完成。
        this.authReady = cloud.auth.handleWorkBuddyMiniProgramCallback(options);
    },

    ensureSession() {
        if (!this.sessionPromise) {
            this.sessionPromise = cloud.auth.getSession();
        }
        return this.sessionPromise;
    },

    resetSession() {
        this.sessionPromise = null;
        this.globalData.family = null;
        this.globalData.babies = [];
    },
});
