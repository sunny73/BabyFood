// 业务数据层：家庭、宝宝、食谱、每日记录。
// 归属由服务端 DEFAULT auth.uid() 与 RLS 决定；这里只补 family_id，不写 owner_id。
const { cloud } = require('./cloud');
const { createTableAccess } = require('./workbuddy-data-access');

const FAMILY_COLUMNS = ['id', 'owner_id', 'name', 'invite_code', 'created_at'];
const MEMBER_COLUMNS = ['id', 'family_id', 'owner_id', 'owner_name', 'created_at'];
const BABY_COLUMNS = ['id', 'family_id', 'name', 'birthday', 'gender', 'allergies', 'note', 'created_at'];
const RECIPE_COLUMNS = ['id', 'family_id', 'title', 'category', 'min_month', 'max_month', 'ingredients', 'steps', 'tips', 'duration_min', 'created_at'];
const LOG_COLUMNS = ['id', 'family_id', 'baby_id', 'log_date', 'meal_type', 'recipe_id', 'title', 'amount', 'reaction', 'note', 'created_at'];

function textOrNull(value) {
    if (value === undefined || value === null) return null;
    const text = String(value).trim();
    return text === '' ? null : text;
}

function intOrNull(value) {
    if (value === undefined || value === null || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? Math.trunc(num) : null;
}

const families = createTableAccess(cloud, {
    table: 'families',
    columns: FAMILY_COLUMNS,
    orderBy: { column: 'created_at', ascending: true },
});

const members = createTableAccess(cloud, {
    table: 'family_members',
    columns: MEMBER_COLUMNS,
    orderBy: { column: 'created_at', ascending: true },
});

const babies = createTableAccess(cloud, {
    table: 'babies',
    columns: BABY_COLUMNS,
    orderBy: { column: 'created_at', ascending: true },
    toRow(payload) {
        return { family_id: payload.family_id, name: textOrNull(payload.name), birthday: payload.birthday };
    },
});

const recipes = createTableAccess(cloud, {
    table: 'recipes',
    columns: RECIPE_COLUMNS,
    orderBy: { column: 'created_at', ascending: false },
    toRow(payload) {
        return {
            family_id: payload.family_id,
            title: textOrNull(payload.title),
            category: textOrNull(payload.category),
            min_month: intOrNull(payload.min_month),
            max_month: intOrNull(payload.max_month),
            ingredients: textOrNull(payload.ingredients),
            steps: textOrNull(payload.steps),
            tips: textOrNull(payload.tips),
            duration_min: intOrNull(payload.duration_min),
        };
    },
});

const logs = createTableAccess(cloud, {
    table: 'meal_logs',
    columns: LOG_COLUMNS,
    orderBy: { column: 'created_at', ascending: true },
    toRow(payload) {
        return {
            family_id: payload.family_id,
            baby_id: intOrNull(payload.baby_id),
            log_date: payload.log_date,
            meal_type: textOrNull(payload.meal_type),
            recipe_id: intOrNull(payload.recipe_id),
            title: textOrNull(payload.title),
            amount: textOrNull(payload.amount),
            reaction: textOrNull(payload.reaction),
            note: textOrNull(payload.note),
        };
    },
});

// 更新只提交本次改动的字段，绝不触碰 family_id / baby_id 之外的归属字段
const logsUpdate = createTableAccess(cloud, {
    table: 'meal_logs',
    columns: LOG_COLUMNS,
    toRow(patch) {
        const row = {};
        if (patch.log_date !== undefined) row.log_date = patch.log_date;
        if (patch.meal_type !== undefined) row.meal_type = textOrNull(patch.meal_type);
        if (patch.baby_id !== undefined) row.baby_id = intOrNull(patch.baby_id);
        if (patch.recipe_id !== undefined) row.recipe_id = intOrNull(patch.recipe_id);
        if (patch.title !== undefined) row.title = textOrNull(patch.title);
        if (patch.amount !== undefined) row.amount = textOrNull(patch.amount);
        if (patch.reaction !== undefined) row.reaction = textOrNull(patch.reaction);
        if (patch.note !== undefined) row.note = textOrNull(patch.note);
        return row;
    },
});

// 宝宝与食谱的更新要保留 family_id 不变，这里单独给出可写字段集合。
const babiesUpdate = createTableAccess(cloud, {
    table: 'babies',
    columns: BABY_COLUMNS,
    toRow(patch) {
        const row = {};
        if (patch.name !== undefined) row.name = textOrNull(patch.name);
        if (patch.birthday !== undefined) row.birthday = patch.birthday;
        if (patch.gender !== undefined) row.gender = textOrNull(patch.gender);
        if (patch.allergies !== undefined) row.allergies = textOrNull(patch.allergies);
        if (patch.note !== undefined) row.note = textOrNull(patch.note);
        return row;
    },
});

const recipesUpdate = createTableAccess(cloud, {
    table: 'recipes',
    columns: RECIPE_COLUMNS,
    toRow(patch) {
        const row = {};
        if (patch.title !== undefined) row.title = textOrNull(patch.title);
        if (patch.category !== undefined) row.category = textOrNull(patch.category);
        if (patch.min_month !== undefined) row.min_month = intOrNull(patch.min_month);
        if (patch.max_month !== undefined) row.max_month = intOrNull(patch.max_month);
        if (patch.ingredients !== undefined) row.ingredients = textOrNull(patch.ingredients);
        if (patch.steps !== undefined) row.steps = textOrNull(patch.steps);
        if (patch.tips !== undefined) row.tips = textOrNull(patch.tips);
        if (patch.duration_min !== undefined) row.duration_min = intOrNull(patch.duration_min);
        return row;
    },
});

function envelope(result) {
    return { data: result && result.data ? result.data : null, error: result ? result.error : null };
}

async function listFamilies() {
    const result = await families.list();
    if (result.error) return { data: [], error: result.error };
    const rows = result.data || [];
    if (rows.length === 0) return { data: [], error: null };
    // 当前家庭优先：自己创建的家庭排在前面
    const { data: session } = await cloud.auth.getSession();
    const uid = session && session.user ? session.user.id : null;
    const sorted = rows.slice().sort((a, b) => {
        const aOwn = a.owner_id === uid ? 0 : 1;
        const bOwn = b.owner_id === uid ? 0 : 1;
        return aOwn - bOwn;
    });
    return { data: sorted, error: null };
}

function createFamily(name) {
    return cloud.database.rpc('create_family', { p_name: name }).then(envelope);
}

function joinFamilyByCode(code) {
    return cloud.database.rpc('join_family_by_code', { p_code: code }).then(envelope);
}

function listMembers(familyId) {
    return cloud.database
        .from('family_members')
        .select(MEMBER_COLUMNS.join(','))
        .eq('family_id', familyId)
        .order('created_at', { ascending: true })
        .then(envelope);
}

function listBabies(familyId) {
    return cloud.database
        .from('babies')
        .select(BABY_COLUMNS.join(','))
        .eq('family_id', familyId)
        .order('created_at', { ascending: true })
        .then(envelope);
}

function createBaby(payload) {
    return babies.create(payload);
}

function updateBaby(id, patch) {
    return babiesUpdate.update(id, patch);
}

function removeBaby(id) {
    return babies.remove(id);
}

function listRecipes(familyId) {
    return cloud.database
        .from('recipes')
        .select(RECIPE_COLUMNS.join(','))
        .eq('family_id', familyId)
        .order('created_at', { ascending: false })
        .then(envelope);
}

function createRecipe(payload) {
    return recipes.create(payload);
}

function updateRecipe(id, patch) {
    return recipesUpdate.update(id, patch);
}

function removeRecipe(id) {
    return recipes.remove(id);
}

// 按日期区间取记录，供周视图与月历视图共用
function listLogsInRange(familyId, fromDate, toDate) {
    return cloud.database
        .from('meal_logs')
        .select(LOG_COLUMNS.join(','))
        .eq('family_id', familyId)
        .gte('log_date', fromDate)
        .lte('log_date', toDate)
        .order('created_at', { ascending: true })
        .then(envelope);
}

function getLog(id) {
    return cloud.database
        .from('meal_logs')
        .select(LOG_COLUMNS.join(','))
        .eq('id', id)
        .maybeSingle()
        .then(envelope);
}

function createLog(payload) {
    return logs.create(payload);
}

function updateLog(id, patch) {
    return logsUpdate.update(id, patch);
}

function removeLog(id) {
    return logs.remove(id);
}

const realStore = {
    listFamilies,
    createFamily,
    joinFamilyByCode,
    listMembers,
    listBabies,
    createBaby,
    updateBaby,
    removeBaby,
    listRecipes,
    createRecipe,
    updateRecipe,
    removeRecipe,
    listLogsInRange,
    getLog,
    createLog,
    updateLog,
    removeLog,
};

// 演示模式：整体换成内存数据层，页面代码无需改动。开关见 utils/demo.js。
const demo = require('./demo');
module.exports = demo.DEMO_MODE ? demo.store : realStore;
