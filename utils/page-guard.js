// 页面守卫：先等登录回调，再确认会话；未登录时页面切到登录态视图。
const { cloud } = require('./cloud');
const session = require('./session');
const demo = require('./demo');

// 返回 session；未登录返回 null（页面此时应展示登录引导）。
async function requireSession(page) {
    // 演示模式：不联网、不登录，直接给假会话
    if (demo.DEMO_MODE) {
        const data = demo.session();
        page.setData({ authState: 'signed-in', user: data.user, authError: '' });
        return data;
    }
    const app = getApp();
    if (app.authReady) {
        const callback = await app.authReady;
        if (callback && callback.error) {
            page.setData({ authState: 'signed-out', authError: callback.error.message || '' });
            return null;
        }
    }
    const result = await cloud.auth.getSession();
    if (result.error || !result.data || !result.data.user) {
        app.resetSession();
        page.setData({ authState: 'signed-out', authError: result.error ? result.error.message : '' });
        return null;
    }
    return result.data;
}

// 登录成功后的统一处理：重置会话缓存，再装载家庭与宝宝。
async function afterSignedIn(page) {
    const app = getApp();
    app.resetSession();
    page.setData({ authState: 'checking', authError: '' });
    if (demo.DEMO_MODE) {
        const data = demo.session();
        page.setData({ authState: 'signed-in', user: data.user });
        return data;
    }
    const result = await cloud.auth.getSession();
    if (result.error || !result.data || !result.data.user) {
        page.setData({ authState: 'signed-out', authError: result.error ? result.error.message : '' });
        return null;
    }
    page.setData({ authState: 'signed-in', user: result.data.user });
    return result.data;
}

async function signOut(page) {
    if (demo.DEMO_MODE) {
        wx.showToast({ title: '演示模式下不退出登录', icon: 'none' });
        return;
    }
    await cloud.auth.signOut();
    getApp().resetSession();
    page.setData({ authState: 'signed-out', user: null, authError: '' });
}

// 首次进入且还没有家庭时，需要先建家庭或加入家庭
function needsFamilySetup() {
    return !session.currentFamily();
}

module.exports = { requireSession, afterSignedIn, signOut, needsFamilySetup };
