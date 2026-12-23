// 食谱编辑：新建或修改家庭自建食谱。
const store = require('../../utils/store');
const guard = require('../../utils/page-guard');
const session = require('../../utils/session');
const builtin = require('../../utils/recipes-builtin');

Page({
    data: {
        authState: 'checking',
        familyId: null,
        recipeId: null,
        isEdit: false,
        title: '',
        category: '',
        categories: [],
        minMonth: '',
        maxMonth: '',
        durationMin: '',
        ingredients: '',
        steps: '',
        tips: '',
        saving: false,
        deleting: false,
        error: '',
    },

    onLoad(options) {
        const opt = options || {};
        this.setData({
            recipeId: opt.id ? Number(opt.id) : null,
            isEdit: !!opt.id,
            categories: builtin.CATEGORIES,
        });
    },

    async onShow() {
        const signed = await guard.requireSession(this);
        if (!signed) return;
        const context = await session.loadContext();
        if (!context.family) {
            wx.redirectTo({ url: '/pages/family/family' });
            return;
        }
        this.setData({ authState: 'signed-in', familyId: context.family.id });
        if (this.data.isEdit) await this.loadRecipe();
    },

    async loadRecipe() {
        const result = await store.listRecipes(this.data.familyId);
        if (result.error) {
            this.setData({ error: result.error.message || '加载失败' });
            return;
        }
        const recipe = (result.data || []).find(item => item.id === this.data.recipeId);
        if (!recipe) {
            this.setData({ error: '这个食谱不存在或已被删除' });
            return;
        }
        this.setData({
            title: recipe.title || '',
            category: recipe.category || '',
            minMonth: recipe.min_month === null || recipe.min_month === undefined ? '' : String(recipe.min_month),
            maxMonth: recipe.max_month === null || recipe.max_month === undefined ? '' : String(recipe.max_month),
            durationMin: recipe.duration_min === null || recipe.duration_min === undefined ? '' : String(recipe.duration_min),
            ingredients: recipe.ingredients || '',
            steps: recipe.steps || '',
            tips: recipe.tips || '',
        });
    },

    onTitleInput(event) {
        this.setData({ title: event.detail.value, error: '' });
    },

    onCategoryTap(event) {
        const value = event.currentTarget.dataset.value;
        this.setData({ category: this.data.category === value ? '' : value });
    },

    onMinMonthInput(event) {
        this.setData({ minMonth: event.detail.value, error: '' });
    },

    onMaxMonthInput(event) {
        this.setData({ maxMonth: event.detail.value, error: '' });
    },

    onDurationInput(event) {
        this.setData({ durationMin: event.detail.value });
    },

    onIngredientsInput(event) {
        this.setData({ ingredients: event.detail.value });
    },

    onStepsInput(event) {
        this.setData({ steps: event.detail.value });
    },

    onTipsInput(event) {
        this.setData({ tips: event.detail.value });
    },

    parseMonth(value, label) {
        const text = (value || '').trim();
        if (text === '') return { ok: true, value: null };
        const num = Number(text);
        if (!Number.isInteger(num) || num < 0 || num > 72) {
            return { ok: false, message: label + '需要填 0 到 72 之间的整数' };
        }
        return { ok: true, value: num };
    },

    async onSave() {
        const title = (this.data.title || '').trim();
        if (title === '') {
            this.setData({ error: '请填写食谱名称' });
            return;
        }
        const min = this.parseMonth(this.data.minMonth, '起始月龄');
        if (!min.ok) {
            this.setData({ error: min.message });
            return;
        }
        const max = this.parseMonth(this.data.maxMonth, '结束月龄');
        if (!max.ok) {
            this.setData({ error: max.message });
            return;
        }
        if (min.value !== null && max.value !== null && max.value < min.value) {
            this.setData({ error: '结束月龄不能小于起始月龄' });
            return;
        }
        const duration = this.parseMonth(this.data.durationMin, '耗时');
        if (!duration.ok) {
            this.setData({ error: '耗时需要填 0 到 72 之间的分钟数' });
            return;
        }

        this.setData({ saving: true, error: '' });
        const payload = {
            title,
            category: this.data.category,
            min_month: min.value,
            max_month: max.value,
            duration_min: duration.value,
            ingredients: this.data.ingredients,
            steps: this.data.steps,
            tips: this.data.tips,
        };
        const result = this.data.isEdit
            ? await store.updateRecipe(this.data.recipeId, payload)
            : await store.createRecipe({ family_id: this.data.familyId, ...payload });
        this.setData({ saving: false });
        if (result.error) {
            this.setData({ error: result.error.message || '保存失败，请重试' });
            return;
        }
        wx.showToast({ title: '已保存', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 500);
    },

    async onDelete() {
        if (!this.data.isEdit) return;
        const confirmed = await new Promise(resolve => {
            wx.showModal({
                title: '删除食谱',
                content: '删除后无法恢复。已经记录过的餐次不会受影响，但点「做法」将看不到内容。确定删除吗？',
                confirmColor: '#e5484d',
                success: res => resolve(!!res.confirm),
                fail: () => resolve(false),
            });
        });
        if (!confirmed) return;
        this.setData({ deleting: true, error: '' });
        const result = await store.removeRecipe(this.data.recipeId);
        this.setData({ deleting: false });
        if (result.error) {
            this.setData({ error: result.error.message || '删除失败，请重试' });
            return;
        }
        wx.showToast({ title: '已删除', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 500);
    },

    goLogin() {
        wx.navigateTo({ url: '/pages/login/login' });
    },
});
