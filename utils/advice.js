// 月龄辅食建议知识库。
// 依据中国营养学会《7～24 月龄婴幼儿喂养指南》与 WHO 辅食添加建议整理，供应用内展示。
// 内容仅作日常参考，不构成医疗建议；过敏、早产、生长异常等情况请遵医嘱。

const STAGES = [
    {
        key: 'under6',
        minMonth: 0,
        maxMonth: 5,
        title: '6 月龄前 · 纯乳喂养',
        summary: '这个阶段只喝奶，不需要任何辅食。',
        texture: '纯母乳或配方奶，按需喂养',
        mealsPerDay: '纯乳',
        milkPerDay: '母乳按需；配方奶约 600～800 毫升',
        points: [
            '满 6 月龄再加辅食，过早添加会增加过敏和肠道负担',
            '纯母乳喂养建议持续到 6 月龄，配方奶宝宝同样满 6 月龄再加',
            '出生后数日起每天补充维生素 D 400 IU',
            '按需喂养，不需要刻意定时定量',
        ],
        tryFoods: [],
        avoid: ['米汤、果汁、米粉等任何辅食', '水（纯母乳宝宝 6 月龄前一般不需额外补水）', '蜂蜜'],
    },
    {
        key: 'm6',
        minMonth: 6,
        maxMonth: 6,
        title: '6 月龄 · 辅食起步',
        summary: '第一口辅食从富含铁的泥糊状开始，一天一次。',
        texture: '细腻泥糊状，能用舌头压碎',
        mealsPerDay: '辅食 1 次（从 1～2 勺起）',
        milkPerDay: '奶仍是主食，约 800～1000 毫升',
        points: [
            '首选强化铁米粉，用奶或水冲成稀糊',
            '连续尝试 3 天无异常，再引入下一种新食材',
            '新食材安排在上午，便于观察反应',
            '不加盐、不加糖、不加酱油和任何调味品',
        ],
        tryFoods: ['强化铁米粉', '南瓜泥', '胡萝卜泥', '土豆泥', '苹果泥', '香蕉泥', '猪肝泥', '鸡肉泥'],
        avoid: ['盐、糖、酱油等调味品', '蜂蜜', '整粒坚果、整颗葡萄等窒息风险食物', '牛奶、鲜奶制品'],
    },
    {
        key: 'm7_8',
        minMonth: 7,
        maxMonth: 8,
        title: '7～8 月龄 · 泥糊进阶',
        summary: '从细泥过渡到稠糊、碎末，引入肉泥和蛋黄。',
        texture: '稠糊状、带颗粒的碎末',
        mealsPerDay: '辅食 2 次',
        milkPerDay: '奶约 600～800 毫升',
        points: [
            '每天保证有富含铁的食材：红肉泥、动物肝脏、强化铁米粉',
            '蛋黄从 1/4 个开始加，观察 3 天无过敏再加量',
            '开始练习用杯子喝水',
            '可以吃手指食物：蒸软的胡萝卜条、香蕉段',
        ],
        tryFoods: ['牛肉泥', '猪肉泥', '鸡肉泥', '猪肝泥', '蛋黄', '鳕鱼泥', '豆腐泥', '西兰花泥', '牛油果', '蓝莓泥'],
        avoid: ['蛋白（1 岁前易过敏）', '盐和调味品', '蜂蜜', '整粒坚果、硬块食物'],
    },
    {
        key: 'm9_11',
        minMonth: 9,
        maxMonth: 11,
        title: '9～11 月龄 · 咀嚼过渡',
        summary: '辅食变稠变碎，鼓励自己用手抓。',
        texture: '碎块、软烂小丁，锻炼咀嚼',
        mealsPerDay: '辅食 2～3 次',
        milkPerDay: '奶约 500～600 毫升',
        points: [
            '主食从泥糊过渡到软饭、烂面条、小馒头',
            '肉菜切成小丁，让宝宝自己抓握进食',
            '每天保证谷薯类 + 肉禽鱼蛋 + 蔬菜 + 水果四大类',
            '逐步和家人同桌吃饭，建立用餐习惯',
        ],
        tryFoods: ['软米饭', '烂面条', '虾仁碎', '三文鱼碎', '全蛋', '蒸蛋羹', '小馄饨', '南瓜条', '西兰花小朵', '溶豆'],
        avoid: ['盐和调味品（1 岁前不加）', '蜂蜜', '整粒坚果、整颗葡萄、果冻', '高糖高盐加工食品'],
    },
    {
        key: 'm12_17',
        minMonth: 12,
        maxMonth: 17,
        title: '12～17 月龄 · 向家庭饮食过渡',
        summary: '可以吃家庭餐，但仍然要少盐少糖、单独制作。',
        texture: '软烂小块，逐步接近大人饭',
        mealsPerDay: '3 餐 + 1～2 次加餐',
        milkPerDay: '奶约 400～500 毫升',
        points: [
            '1 岁后可少量加盐，但仍要清淡，每天不超过 1 克',
            '食物种类丰富，每天至少 12 种食材、每周 25 种以上',
            '三餐两点，规律定时，不追喂、不边吃边玩',
            '继续每天补充维生素 D 400 IU',
        ],
        tryFoods: ['家庭软饭', '清蒸鱼', '肉丸', '蔬菜粥', '全麦面包', '蒸蛋', '水果块', '酸奶（无糖）', '奶酪'],
        avoid: ['高盐腌制食品', '含糖饮料、果汁', '整粒坚果', '生食海鲜', '大量蜂蜜'],
    },
    {
        key: 'm18_plus',
        minMonth: 18,
        maxMonth: 72,
        title: '18 月龄以上 · 和家人一起吃',
        summary: '基本和大人吃一样的食物，注意少盐少油、种类多样。',
        texture: '普通家庭餐，切成合适大小',
        mealsPerDay: '3 餐 + 2 次加餐',
        milkPerDay: '奶约 300～500 毫升',
        points: [
            '每天盐控制在 2 克以内，糖越少越好',
            '每天 12 种以上食材，每周 25 种以上',
            '固定用餐位置和时间，20～30 分钟吃完一餐',
            '不强迫进食，用反复呈现的方式引导接受新食物',
        ],
        tryFoods: ['各类家常菜', '杂粮饭', '鱼虾', '瘦肉', '鸡蛋', '豆制品', '绿叶菜', '时令水果'],
        avoid: ['含糖饮料、油炸食品', '整粒坚果、硬糖', '高盐零食', '含咖啡因饮品'],
    },
];

function stageForMonth(months) {
    if (months === null || months === undefined || !Number.isFinite(months) || months < 0) {
        return STAGES[0];
    }
    for (const stage of STAGES) {
        if (months >= stage.minMonth && months <= stage.maxMonth) {
            return stage;
        }
    }
    return STAGES[STAGES.length - 1];
}

// 每日建议：从对应阶段的推荐食材里按日期轮换，给出当天可以尝试的方向。
// 同一天同一月龄返回同样的内容，避免每次打开都变。
function dailyAdvice(stage, dateText, seed) {
    const pool = stage.tryFoods;
    if (!pool || pool.length === 0) {
        return {
            headline: stage.summary,
            items: stage.points.slice(0, 2),
        };
    }
    const base = typeof seed === 'number' && Number.isFinite(seed) ? seed : 0;
    let hash = base;
    for (let i = 0; i < dateText.length; i += 1) {
        hash = (hash * 31 + dateText.charCodeAt(i)) % 100000;
    }
    const first = pool[hash % pool.length];
    const second = pool[(hash + 3) % pool.length];
    const third = pool[(hash + 6) % pool.length];
    const picks = [first];
    if (second !== first) picks.push(second);
    if (third !== first && third !== second) picks.push(third);

    const tip = stage.points[hash % stage.points.length];
    return {
        headline: '今天可以试试：' + picks.join('、'),
        items: [tip],
        picks,
    };
}

module.exports = { STAGES, stageForMonth, dailyAdvice };
