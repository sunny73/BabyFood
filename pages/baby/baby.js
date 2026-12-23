// 宝宝档案：新增或修改宝宝信息。生日决定月龄，月龄决定辅食建议。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');

Page({
    data: {
        authState: 'checking',
        familyId: null,
        babyId: null,
        isEdit: false,
        name: '',
        birthday: '',
        gender: '',
        allergies: '',
        note: '',
        saving: false,
        deleting: false,
        error: '',
        today: '',
    },

    onLoad() {
        this.setData({ today: dateUtil.today() });
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        const family = context.family;
        if (!family) {
            wx.redirectTo({ url: '/pages/family/family' });
            return;
        }
        const baby = session.currentBaby();
        this.setData({
            authState: 'signed-in',
            familyId: family.id,
            babyId: baby ? baby.id : null,
            isEdit: !!baby,
            name: baby ? baby.name || '' : '',
            birthday: baby ? baby.birthday || '' : '',
            gender: baby ? baby.gender || '' : '',
            allergies: baby ? baby.allergies || '' : '',
            note: baby ? baby.note || '' : '',
            error: '',
        });
    },

    onNameInput(event) {
        this.setData({ name: event.detail.value, error: '' });
    },

    onBirthdayChange(event) {
        this.setData({ birthday: event.detail.value, error: '' });
    },

    onGenderTap(event) {
        this.setData({ gender: event.currentTarget.dataset.value });
    },

    onAllergiesInput(event) {
        this.setData({ allergies: event.detail.value });
    },

    onNoteInput(event) {
        this.setData({ note: event.detail.value });
    },

    async onSave() {
        const name = (this.data.name || '').trim();
        if (name === '') {
            this.setData({ error: '请填写宝宝小名' });
            return;
        }
        if (!dateUtil.validBirthday(this.data.birthday)) {
            this.setData({ error: '请选择有效的出生日期（不能晚于今天）' });
            return;
        }
        this.setData({ saving: true, error: '' });
        const payload = {
            name,
            birthday: this.data.birthday,
            gender: this.data.gender,
            allergies: this.data.allergies,
            note: this.data.note,
        };
        const result = this.data.isEdit
            ? await store.updateBaby(this.data.babyId, payload)
            : await store.createBaby({ family_id: this.data.familyId, ...payload });
        this.setData({ saving: false });
        if (result.error) {
            this.setData({ error: result.error.message || '保存失败，请重试' });
            return;
        }
        await session.loadContext();
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 600);
    },

    async onDelete() {
        if (!this.data.isEdit) return;
        const confirmed = await new Promise(resolve => {
            wx.showModal({
                title: '删除宝宝档案',
                content: '删除后，这个宝宝名下的所有饮食记录也会一起删除，无法恢复。确定删除吗？',
                confirmColor: '#e5484d',
                success: res => resolve(!!res.confirm),
                fail: () => resolve(false),
            });
        });
        if (!confirmed) return;
        this.setData({ deleting: true, error: '' });
        const result = await store.removeBaby(this.data.babyId);
        this.setData({ deleting: false });
        if (result.error) {
            this.setData({ error: result.error.message || '删除失败，请重试' });
            return;
        }
        await session.loadContext();
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 600);
    },
});
