// 餐次与食物展示约定（今日 / 日历 / 营养总结三页共用）。
// 只影响展示：数据库里 meal_type 仍存「早餐 / 午餐 / 晚餐 / 加餐」。
const MEALS = [
    { type: '早餐', label: '早餐', icon: '🥣', theme: 'breakfast' },
    { type: '午餐', label: '午餐', icon: '🍴', theme: 'lunch' },
    { type: '加餐', label: '下午茶/水果', icon: '🍓', theme: 'snack' },
    { type: '晚餐', label: '晚餐', icon: '🍱', theme: 'dinner' },
];

const MEAL_TYPES = MEALS.map(item => item.type);

function mealOf(type) {
    for (let i = 0; i < MEALS.length; i += 1) {
        if (MEALS[i].type === type) return MEALS[i];
    }
    return { type: type || '午餐', label: type || '午餐', icon: '🍲', theme: 'lunch' };
}

function mealRank(type) {
    const index = MEAL_TYPES.indexOf(type);
    return index < 0 ? MEAL_TYPES.length : index;
}

// 根据菜名推断一个圆形食物图标，代替实拍缩略图。
function foodIcon(text) {
    const t = String(text || '');
    if (/鸡|鸭|鹅/.test(t)) return '🍗';
    if (/牛肉|猪|羊|排骨|肉/.test(t)) return '🥩';
    if (/三文鱼|鳕鱼|鱼/.test(t)) return '🐟';
    if (/虾/.test(t)) return '🦐';
    if (/蛋/.test(t)) return '🥚';
    if (/肝|血/.test(t)) return '🫀';
    if (/苹果/.test(t)) return '🍎';
    if (/香蕉/.test(t)) return '🍌';
    if (/蓝莓|草莓|莓/.test(t)) return '🫐';
    if (/梨/.test(t)) return '🍐';
    if (/南瓜|红薯|胡萝卜|土豆/.test(t)) return '🥕';
    if (/西兰花|菠菜|青菜|白菜|生菜|蔬菜|菜泥/.test(t)) return '🥦';
    if (/番茄|西红柿/.test(t)) return '🍅';
    if (/玉米/.test(t)) return '🌽';
    if (/豆腐|豆/.test(t)) return '🥛';
    if (/奶/.test(t)) return '🥛';
    if (/米糊|米粉|粥|饭|面|谷物|燕麦|大米|小米|米/.test(t)) return '🥣';
    return '🍲';
}

function iconBg(text) {
    const icon = foodIcon(text);
    if (['🥩', '🍗', '🐟', '🦐', '🥚', '🫀'].indexOf(icon) >= 0) return '#fff0e6';
    if (['🍎', '🍌', '🫐', '🍐', '🍓'].indexOf(icon) >= 0) return '#ffeef2';
    if (['🥕', '🥦', '🍅', '🌽'].indexOf(icon) >= 0) return '#eaf8ee';
    return '#fff7e6';
}

module.exports = { MEALS, MEAL_TYPES, mealOf, mealRank, foodIcon, iconBg };
