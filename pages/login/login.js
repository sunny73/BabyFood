// 登录页：微信一键登录为主，邮箱验证码作为备用方式。
const { cloud } = require('../../utils/cloud');
const guard = require('../../utils/page-guard');

Page({
    data: {
        authState: 'checking',
        user: null,
        authError: '',
        wechatLoading: false,
        showEmail: false,
        redirect: '',
    },

    onLoad(options) {
        this.setData({ redirect: (options && options.redirect) || '' });
    },

    async onShow() {
        const session = await guard.requireSession(this);
        if (session) {
            this.setData({ authState: 'signed-in', user: session.user });
            this.goNext();
        }
    },

    goNext() {
        const target = this.data.redirect || '/pages/index/index';
        wx.reLaunch({ url: target });
    },

    toggleEmail() {
        this.setData({ showEmail: !this.data.showEmail });
    },

    async onWechatLogin() {
        if (this.data.wechatLoading) return;
        this.setData({ wechatLoading: true, authError: '' });
        wx.login({
            success: async res => {
                try {
                    const appid = wx.getAccountInfoSync().miniProgram.appId;
                    const result = await cloud.auth.signInWithWechat(res.code, appid);
                    if (result.error) {
                        this.setData({ wechatLoading: false, authError: result.error.message || '登录失败，请重试' });
                        return;
                    }
                    this.setData({ wechatLoading: false });
                    await guard.afterSignedIn(this);
                    this.goNext();
                } catch (error) {
                    console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
                        stage: 'wechat-login-handler',
                        message: error && error.message ? error.message : '微信登录失败，请重试',
                    }));
                    this.setData({ wechatLoading: false, authError: '微信登录失败，请重试' });
                }
            },
            fail: error => {
                console.error('[WorkBuddy Cloud] login failed', JSON.stringify({
                    stage: 'wx.login',
                    message: error && error.errMsg ? error.errMsg : 'wx.login failed',
                }));
                this.setData({ wechatLoading: false, authError: '无法唤起微信登录，请重试' });
            },
        });
    },

    async onEmailSignedIn() {
        await guard.afterSignedIn(this);
        this.goNext();
    },
});
