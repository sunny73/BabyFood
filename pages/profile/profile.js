// 我的：账号、宝宝档案、家庭入口、月龄建议、退出登录。
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');

Page({
    data: {
        authState: 'checking',
        user: null,
        family: null,
        baby: null,
        ageText: '',
        menuGroups: [],
        signingOut: false,
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        const baby = session.currentBaby();
        this.setData({
            authState: 'signed-in',
            user: signed.user,
            family: context.family,
            baby,
            ageText: baby ? dateUtil.ageText(baby.birthday) : '',
        });
        this.setData({
            menuGroups: [
                {
                    key: 'baby',
                    items: [
                        { key: 'baby', text: '宝宝档案', desc: baby ? baby.name + ' · ' + (baby ? this.data.ageText : '') : '还没有添加', path: '/pages/baby/baby' },
                        { key: 'advice', text: '月龄辅食建议', desc: '按月龄查看完整建议', path: '/pages/advice/advice' },
                        { key: 'summary', text: '营养总结', desc: '周总结 / 月总结，看吃得是否全面', path: '/pages/summary/summary?view=week' },
                    ],
                },
                {
                    key: 'family',
                    items: [
                        { key: 'family', text: '家庭与邀请码', desc: context.family ? context.family.name : '还没有家庭', path: '/pages/family/family' },
                        { key: 'recipes', text: '食谱库', desc: '内置 + 自建食谱', path: '/pages/recipes/recipes' },
                    ],
                },
            ],
        });
    },

    onMenuTap(event) {
        const path = event.currentTarget.dataset.path;
        if (!path) {
            wx.showToast({ title: '该功能暂未接入', icon: 'none' });
            return;
        }
        wx.navigateTo({ url: path }).catch(() => {
            wx.showToast({ title: '页面暂未开放', icon: 'none' });
        });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },

    async onSignOut() {
        const confirmed = await new Promise(resolve => {
            wx.showModal({
                title: '退出登录',
                content: '退出后需要重新登录才能查看记录。确定退出吗？',
                success: res => resolve(!!res.confirm),
                fail: () => resolve(false),
            });
        });
        if (!confirmed) return;
        this.setData({ signingOut: true });
        await guard.signOut(this);
        this.setData({ signingOut: false, family: null, baby: null });
    },
});
