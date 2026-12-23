// 家庭设置：没有家庭时建家庭或用邀请码加入；已有家庭时展示邀请码给家人。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');

Page({
    data: {
        authState: 'checking',
        family: null,
        members: [],
        inviteCode: '',
        joinCode: '',
        familyName: '',
        creating: false,
        joining: false,
        error: '',
        hasFamily: false,
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        this.setData({ authState: 'signed-in' });
        await this.reload();
    },

    async reload() {
        const context = await session.loadContext();
        if (context.error) {
            this.setData({ error: context.error });
        }
        const family = context.family;
        if (!family) {
            this.setData({ family: null, hasFamily: false, members: [], inviteCode: '' });
            return;
        }
        const members = await store.listMembers(family.id);
        this.setData({
            family,
            hasFamily: true,
            inviteCode: family.invite_code || '',
            members: members.error ? [] : (members.data || []),
            error: members.error ? members.error.message : '',
        });
    },

    onNameInput(event) {
        this.setData({ familyName: event.detail.value, error: '' });
    },

    onCodeInput(event) {
        this.setData({ joinCode: event.detail.value, error: '' });
    },

    async onCreateFamily() {
        const name = (this.data.familyName || '').trim();
        if (name === '') {
            this.setData({ error: '请填写家庭名称，例如「小满家」' });
            return;
        }
        this.setData({ creating: true, error: '' });
        const result = await store.createFamily(name);
        this.setData({ creating: false });
        if (result.error) {
            this.setData({ error: result.error.message || '创建失败，请重试' });
            return;
        }
        this.setData({ familyName: '' });
        await this.reload();
        wx.showToast({ title: '家庭已创建', icon: 'success' });
    },

    async onJoinFamily() {
        const code = (this.data.joinCode || '').trim();
        if (code === '') {
            this.setData({ error: '请输入家人分享的邀请码' });
            return;
        }
        this.setData({ joining: true, error: '' });
        const result = await store.joinFamilyByCode(code);
        this.setData({ joining: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加入失败，请核对邀请码' });
            return;
        }
        this.setData({ joinCode: '' });
        await this.reload();
        wx.showToast({ title: '已加入家庭', icon: 'success' });
    },

    onCopyCode() {
        if (!this.data.inviteCode) return;
        wx.setClipboardData({
            data: this.data.inviteCode,
            success() {
                wx.showToast({ title: '邀请码已复制', icon: 'success' });
            },
        });
    },

    goHome() {
        wx.switchTab({ url: '/pages/index/index' });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
