// 月龄辅食建议：当前月龄的完整建议 + 全部阶段切换查看。
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const advice = require('../../utils/advice');

Page({
    data: {
        authState: 'checking',
        baby: null,
        months: null,
        ageText: '',
        stages: [],
        activeKey: '',
        active: null,
        isCurrent: false,
    },

    onLoad(options) {
        const opt = options || {};
        this.queryMonths = opt.months !== undefined && opt.months !== '' ? Number(opt.months) : null;
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const baby = session.currentBaby();
        let months = this.queryMonths;
        if (months === null || !Number.isFinite(months)) {
            const age = baby ? dateUtil.ageOf(baby.birthday) : null;
            months = age ? age.months : 0;
        }
        const active = advice.stageForMonth(months);
        this.setData({
            authState: 'signed-in',
            baby,
            months,
            ageText: baby ? dateUtil.ageText(baby.birthday) : '',
            stages: advice.STAGES,
            activeKey: active.key,
            active,
            isCurrent: true,
        });
    },

    onStageTap(event) {
        const key = event.currentTarget.dataset.key;
        const active = this.data.stages.find(item => item.key === key);
        if (!active) return;
        this.setData({ activeKey: key, active, isCurrent: false });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },

    goBaby() {
        wx.navigateTo({ url: '/pages/baby/baby' });
    },
});
