// 食谱详情：食材、做法、小贴士。自建食谱可编辑，内置食谱只读。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const dateUtil = require('../../utils/date');
const builtin = require('../../utils/recipes-builtin');

Page({
    data: {
        authState: 'checking',
        recipe: null,
        ingredientLines: [],
        stepLines: [],
        isBuiltin: false,
        fits: false,
        months: null,
        babyName: '',
        loading: false,
        error: '',
    },

    onLoad(options) {
        const opt = options || {};
        this.builtinId = opt.builtin || '';
        this.recipeId = opt.id ? Number(opt.id) : null;
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const baby = session.currentBaby();
        const months = baby ? (dateUtil.ageOf(baby.birthday) || { months: 0 }).months : null;
        this.setData({
            authState: 'signed-in',
            months,
            babyName: baby ? baby.name || '' : '',
        });
        if (this.builtinId) {
            this.showRecipe(builtin.findBuiltin(this.builtinId), true);
            return;
        }
        if (!this.recipeId) {
            this.setData({ error: '缺少食谱参数' });
            return;
        }
        await this.loadCustom(this.recipeId);
    },

    async loadCustom(id) {
        this.setData({ loading: true, error: '' });
        const result = await store.listRecipes(session.currentFamily() ? session.currentFamily().id : 0);
        this.setData({ loading: false });
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败，请重试' });
            return;
        }
        const recipe = (result.data || []).find(item => item.id === id);
        if (!recipe) {
            this.setData({ error: '这个食谱不存在或已被删除' });
            return;
        }
        this.showRecipe(recipe, false);
    },

    showRecipe(recipe, isBuiltin) {
        if (!recipe) {
            this.setData({ error: '这个食谱不存在或已被删除' });
            return;
        }
        this.setData({
            recipe,
            isBuiltin,
            fits: this.data.months === null ? true : builtin.fitsMonth(recipe, this.data.months),
            ingredientLines: this.splitLines(recipe.ingredients),
            stepLines: this.splitLines(recipe.steps),
        });
    },

    splitLines(text) {
        if (!text) return [];
        return String(text)
            .split('\n')
            .map(line => line.trim())
            .filter(line => line !== '');
    },

    onRetry() {
        if (this.recipeId) this.loadCustom(this.recipeId);
    },

    goEdit() {
        if (this.data.isBuiltin || !this.data.recipe) return;
        wx.navigateTo({ url: '/pages/recipe-edit/recipe-edit?id=' + this.data.recipe.id });
    },

    goUse() {
        const recipe = this.data.recipe;
        if (!recipe) return;
        const title = encodeURIComponent(recipe.title);
        if (this.data.isBuiltin) {
            wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + dateUtil.today() + '&title=' + title });
        } else {
            wx.navigateTo({ url: '/pages/log-edit/log-edit?date=' + dateUtil.today() + '&title=' + title + '&recipeId=' + recipe.id });
        }
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
