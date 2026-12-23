// 会话与家庭上下文：所有页面共用，避免每页重复实现登录判断。
const { cloud } = require('./cloud');
const store = require('./store');
const demo = require('./demo');

// 注意：不要在模块顶层声明名为 App 的变量，预览运行时会与全局 App 冲突。
// 统一用函数惰性取应用实例。
function appInstance() {
    return getApp();
}

function isSignedIn(session) {
    return !!(session && session.user);
}

// 恢复会话；有会话时顺带把家庭与宝宝上下文装载到 globalData。
async function restoreSession() {
    if (demo.DEMO_MODE) {
        const data = demo.session();
        return { signedIn: true, user: data.user, error: '' };
    }
    const result = await cloud.auth.getSession();
    if (result.error || !isSignedIn(result.data)) {
        appInstance().resetSession();
        return { signedIn: false, error: result.error ? result.error.message : '' };
    }
    return { signedIn: true, user: result.data.user, error: '' };
}

// 载入当前用户的家庭列表，并把第一个家庭与宝宝写入 globalData。
async function loadContext() {
    const app = appInstance();
    const families = await store.listFamilies();
    if (families.error) {
        return { family: null, babies: [], error: families.error.message };
    }
    const list = families.data || [];
    if (list.length === 0) {
        app.globalData.family = null;
        app.globalData.babies = [];
        return { family: null, babies: [], error: '' };
    }
    const family = list[0];
    const babies = await store.listBabies(family.id);
    if (babies.error) {
        app.globalData.family = family;
        app.globalData.babies = [];
        return { family, babies: [], error: babies.error.message };
    }
    app.globalData.family = family;
    app.globalData.babies = babies.data || [];
    return { family, babies: app.globalData.babies, error: '' };
}

function currentFamily() {
    const app = appInstance();
    return (app && app.globalData && app.globalData.family) || null;
}

function currentBaby() {
    const app = appInstance();
    const babies = (app && app.globalData && app.globalData.babies) || [];
    return babies.length > 0 ? babies[0] : null;
}

module.exports = { restoreSession, loadContext, currentFamily, currentBaby };
