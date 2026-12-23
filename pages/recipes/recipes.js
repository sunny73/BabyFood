// 食谱库：内置食谱 + 家庭自建食谱，可按月龄和分类筛选。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const builtin = require('../../utils/recipes-builtin');

Page({
    data: {
        authState: 'checking',
        familyId: null,
        months: null,
        babyName: '',
        tab: 'all',
        category: '',
        categories: [],
        onlyFit: false,
        items: [],
        loading: false,
        error: '',
        hasFamily: false,
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            this.setData({ authState: 'signed-in', hasFamily: false });
            return;
        }
        const baby = session.currentBaby();
        const months = baby ? (dateUtil.ageOf(baby.birthday) || { months: 0 }).months : null;
        this.setData({
            authState: 'signed-in',
            hasFamily: true,
            familyId: context.family.id,
            months,
            babyName: baby ? baby.name || '' : '',
            categories: builtin.CATEGORIES,
        });
        await this.loadRecipes();
    },

    async loadRecipes() {
        this.setData({ loading: true, error: '' });
        const result = await store.listRecipes(this.data.familyId);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }
        const custom = (result.data || []).map(item => ({
            key: 'custom-' + item.id,
            id: item.id,
            builtin: false,
            title: item.title,
            category: item.category || '其他',
            min_month: item.min_month,
            max_month: item.max_month,
            duration_min: item.duration_min,
            hasDetail: !!(item.ingredients || item.steps),
        }));
        const built = builtin.BUILTIN_RECIPES.map(item => ({
            key: item.id,
            id: item.id,
            builtin: true,
            title: item.title,
            category: item.category,
            min_month: item.min_month,
            max_month: item.max_month,
            duration_min: item.duration_min,
            hasDetail: true,
        }));
        const all = custom.concat(built);
        this.setData({ items: all });
        this.applyFilter(all);
    },

    applyFilter(all) {
        const source = all || this.data.items;
        const months = this.data.months;
        const filtered = source.filter(item => {
            if (this.data.tab === 'custom' && item.builtin) return false;
            if (this.data.tab === 'builtin' && !item.builtin) return false;
            if (this.data.category && item.category !== this.data.category) return false;
            if (this.data.onlyFit && months !== null && !builtin.fitsMonth(item, months)) return false;
            return true;
        }).map(item => ({
            ...item,
            fits: months === null ? true : builtin.fitsMonth(item, months),
            monthLabel: item.min_month !== null && item.min_month !== undefined
                ? item.min_month + '-' + item.max_month + ' 月龄'
                : '不限月龄',
        }));
        this.setData({ filtered });
    },

    onTab(event) {
        this.setData({ tab: event.currentTarget.dataset.tab });
        this.applyFilter();
    },

    onCategoryTap(event) {
        const value = event.currentTarget.dataset.value;
        this.setData({ category: this.data.category === value ? '' : value });
        this.applyFilter();
    },

    onToggleFit() {
        this.setData({ onlyFit: !this.data.onlyFit });
        this.applyFilter();
    },

    onRetry() {
        this.loadRecipes();
    },

    goDetail(event) {
        const dataset = event.currentTarget.dataset;
        if (dataset.builtin === 'true') {
            wx.navigateTo({ url: '/pages/recipe-detail/recipe-detail?builtin=' + dataset.id });
        } else {
            wx.navigateTo({ url: '/pages/recipe-detail/recipe-detail?id=' + dataset.id });
        }
    },

    goCreate() {
        wx.navigateTo({ url: '/pages/recipe-edit/recipe-edit' });
    },

    goFamily() {
        wx.navigateTo({ url: '/pages/family/family' });
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
