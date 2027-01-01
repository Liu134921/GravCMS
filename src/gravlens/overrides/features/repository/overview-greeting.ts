const SOLAR_FESTIVALS: Record<string, string> = {
  '1-1': '元旦',
  '2-14': '情人节',
  '3-8': '妇女节',
  '3-12': '植树节',
  '4-1': '愚人节',
  '5-1': '劳动节',
  '5-4': '青年节',
  '6-1': '儿童节',
  '7-1': '建党节',
  '8-1': '建军节',
  '9-10': '教师节',
  '10-1': '国庆节',
  '12-24': '平安夜',
  '12-25': '圣诞节',
}

const NATIONAL_DAYS: Record<string, { name: string; line: string }> = {
  '1-10': { name: '中国人民警察节', line: '向人民警察致敬。' },
  '4-15': { name: '全民国家安全教育日', line: '国家安全，人人有责。' },
  '4-24': { name: '中国航天日', line: '逐梦星辰，探索不停。' },
  '5-12': { name: '全国防灾减灾日', line: '防灾减灾，守护平安。' },
  '5-30': { name: '全国科技工作者日', line: '致敬科技工作者。' },
  '8-8': { name: '全民健身日', line: '动起来，练出好状态。' },
  '8-15': { name: '全国生态日', line: '爱护生态，从身边做起。' },
  '8-19': { name: '中国医师节', line: '向医务工作者致敬。' },
  '9-3': {
    name: '中国人民抗日战争胜利纪念日',
    line: '铭记历史，吾辈自强。',
  },
  '9-30': { name: '烈士纪念日', line: '缅怀先烈，致敬英雄。' },
  '11-9': { name: '全国消防日', line: '留意用火用电，守住安全。' },
  '12-2': { name: '全国交通安全日', line: '守交规，平安出行。' },
  '12-4': { name: '国家宪法日', line: '尊崇宪法，遵守法律。' },
  '12-13': {
    name: '南京大屠杀死难者国家公祭日',
    line: '铭记历史，珍爱和平。',
  },
}

const LUNAR_FESTIVALS: Record<string, Record<number, string>> = {
  正月: { 1: '春节', 15: '元宵节' },
  五月: { 5: '端午节' },
  七月: { 7: '七夕节' },
  八月: { 15: '中秋节' },
  九月: { 9: '重阳节' },
  腊月: { 8: '腊八节' },
}

const FESTIVAL_BLESSINGS: Record<string, string> = {
  元旦: '新的一年，愿你顺顺利利。',
  情人节: '愿有情人终成眷属。',
  妇女节: '愿每一位她都被尊重、被善待。',
  植树节: '愿种下的每一棵树都长成荫。',
  愚人节: '今天开心就好，别被整太惨。',
  劳动节: '愿每一份辛苦都有回报。',
  青年节: '愿你眼里有光，脚下有路。',
  儿童节: '愿你一直保留一点孩子气。',
  建党节: '愿日子越来越有奔头。',
  建军节: '致敬守护，愿山河无恙。',
  教师节: '愿每一位老师都被记得。',
  国庆节: '愿祖国繁荣昌盛，日子红红火火。',
  平安夜: '愿今夜平安，明天也顺心。',
  圣诞节: '愿你收到想要的礼物。',
  清明节: '愿故人安好，生者珍重。',
  母亲节: '愿妈妈健康顺心，少操点心。',
  父亲节: '愿老爸身体硬朗，天天舒心。',
  春节: '新春快乐，愿你事事顺心。',
  元宵节: '愿月圆人圆，日子甜甜。',
  端午节: '记得吃粽子，愿端午安康。',
  七夕节: '愿心上人刚好也惦记你。',
  中秋节: '愿人月两圆，家人安康。',
  重阳节: '愿家中长辈健康长寿。',
  腊八节: '记得喝碗热粥，暖暖胃。',
  除夕: '辞旧迎新，愿新一年顺顺利利。',
}

const NATIONAL_BLESSINGS: Record<string, string> = {
  中国人民警察节: '愿每一次出警都平安归来。',
  全民国家安全教育日: '愿家国安宁，日子安稳。',
  中国航天日: '愿探索的脚步越走越远。',
  全国防灾减灾日: '愿平安常伴，无灾无难。',
  全国科技工作者日: '愿每一份钻研都有回响。',
  全民健身日: '愿身体硬朗，心情舒展。',
  全国生态日: '愿山清水秀，四季常青。',
  中国医师节: '愿医者仁心被温柔以待。',
  中国人民抗日战争胜利纪念日: '愿山河无恙，国泰民安。',
  烈士纪念日: '愿英魂安息，山河长青。',
  全国消防日: '愿每次出警都平安归来。',
  全国交通安全日: '愿一路顺风，平安到家。',
  国家宪法日: '愿公平正义常在身边。',
  南京大屠杀死难者国家公祭日: '愿和平长久，悲剧不再重演。',
  全国中小学生安全教育日: '愿每一天都平平安安。',
  全国助残日: '愿善意常在，彼此照亮。',
  文化和自然遗产日: '愿老手艺、老故事一直被记得。',
  中国农民丰收节: '愿风调雨顺，五谷丰登。',
}

function lunarParts(date: Date) {
  try {
    const formatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      month: 'long',
      day: 'numeric',
    })
    const parts = formatter.formatToParts(date)
    const month = parts.find((part) => part.type === 'month')?.value
    const day = Number(parts.find((part) => part.type === 'day')?.value)
    if (!month || !Number.isFinite(day)) return null
    return { month, day }
  } catch {
    return null
  }
}

function qingmingDay(year: number) {
  const shortYear = year % 100
  return (
    Math.floor(shortYear * 0.2422 + 4.81) - Math.floor((shortYear - 1) / 4)
  )
}

const EQUINOX_TERMS: Array<[number, number, number]> = [
  [485, 324.96, 1934.136],
  [203, 337.23, 32964.467],
  [199, 342.08, 20.186],
  [182, 27.85, 445267.112],
  [156, 73.14, 45036.886],
  [136, 171.52, 22518.443],
  [77, 222.54, 65928.934],
  [74, 296.72, 3034.906],
  [70, 243.58, 9037.513],
  [58, 119.81, 33718.147],
  [52, 297.17, 150.678],
  [50, 21.02, 2281.226],
  [45, 247.54, 29929.562],
  [44, 325.15, 31555.956],
  [29, 60.93, 4443.417],
  [18, 155.12, 67555.328],
  [17, 288.79, 4562.452],
  [16, 198.04, 62894.029],
  [14, 199.76, 31436.921],
  [12, 95.39, 14577.848],
  [12, 287.11, 31931.756],
  [12, 320.81, 34777.259],
  [9, 227.73, 1222.114],
  [8, 15.45, 16859.074],
]

function autumnEquinoxDay(year: number) {
  const y = (year - 2000) / 1000
  const jde0 =
    2451810.21715 +
    365242.01767 * y -
    0.11575 * y * y +
    0.00337 * y * y * y +
    0.00078 * y * y * y * y
  const t = (jde0 - 2451545) / 36525
  const radians = Math.PI / 180
  let s = 0
  for (const [a, b, c] of EQUINOX_TERMS) {
    s += a * Math.cos((b + c * t) * radians)
  }
  const w = 35999.373 * t - 2.47
  const delta =
    1 + 0.0334 * Math.cos(w * radians) + 0.0007 * Math.cos(2 * w * radians)
  const jde = jde0 + (0.00001 * s) / delta
  const chinaDate = new Date((jde - 2440587.5) * 86400000 + 8 * 3600000)
  return chinaDate.getUTCDate()
}

function nationalDayOn(date: Date) {
  const fixed = NATIONAL_DAYS[`${date.getMonth() + 1}-${date.getDate()}`]
  if (fixed) return fixed

  const month = date.getMonth()
  const day = date.getDate()
  const weekday = date.getDay()
  if (month === 2 && weekday === 1 && day >= 25) {
    return { name: '全国中小学生安全教育日', line: '安全记心间，平安每一天。' }
  }
  if (month === 4 && weekday === 0 && day >= 15 && day <= 21) {
    return { name: '全国助残日', line: '多一份理解，多一份关爱。' }
  }
  if (month === 5 && weekday === 6 && day >= 8 && day <= 14) {
    return { name: '文化和自然遗产日', line: '守护文化遗产，传承历史文脉。' }
  }
  if (month === 8 && day === autumnEquinoxDay(date.getFullYear())) {
    return { name: '中国农民丰收节', line: '致敬耕耘，珍惜粮食。' }
  }
  return null
}

function festivalsOn(date: Date) {
  const festivals: string[] = []
  const lunar = lunarParts(date)
  const solarFestival =
    SOLAR_FESTIVALS[`${date.getMonth() + 1}-${date.getDate()}`]
  if (solarFestival) festivals.push(solarFestival)
  if (
    date.getMonth() === 3 &&
    date.getDate() === qingmingDay(date.getFullYear())
  ) {
    festivals.push('清明节')
  }

  if (date.getMonth() === 4 && date.getDay() === 0 && date.getDate() >= 8 && date.getDate() <= 14) {
    festivals.push('母亲节')
  }
  if (date.getMonth() === 5 && date.getDay() === 0 && date.getDate() >= 15 && date.getDate() <= 21) {
    festivals.push('父亲节')
  }

  if (lunar) {
    const lunarFestival = LUNAR_FESTIVALS[lunar.month]?.[lunar.day]
    if (lunarFestival) festivals.push(lunarFestival)
    const tomorrow = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      12,
    )
    const nextLunar = lunarParts(tomorrow)
    if (nextLunar?.month === '正月' && nextLunar.day === 1) {
      festivals.push('除夕')
    }
  }

  return festivals
}

export function dayPeriodFor(date = new Date()) {
  const hour = date.getHours()
  if (hour < 5) return '凌晨'
  if (hour < 11) return '早上'
  if (hour < 13) return '中午'
  if (hour < 18) return '下午'
  if (hour < 23) return '晚上'
  return '午夜'
}

export function overviewGreeting(displayName: string, date = new Date()) {
  const period = dayPeriodFor(date)
  const nationalDay = nationalDayOn(date)
  if (nationalDay) {
    return `${displayName}，${period}好！今天是${nationalDay.name}，${nationalDay.line}`
  }
  const festivals = festivalsOn(date)
  if (festivals.length > 0) {
    if (festivals.length === 1 && festivals[0] === '清明节') {
      return `${displayName}，${period}好！清明节安康。`
    }
    return `${displayName}，${period}好！${festivals.join('、')}快乐！`
  }
  const hour = date.getHours()
  if (hour < 6) return `夜深了，${displayName}`
  if (hour < 12) return `早上好，${displayName}`
  if (hour < 18) return `下午好，${displayName}`
  return `晚上好，${displayName}`
}


export function overviewBlessing(date = new Date()) {
  const nationalDay = nationalDayOn(date)
  if (nationalDay) {
    return NATIONAL_BLESSINGS[nationalDay.name] ?? nationalDay.line
  }
  const festivals = festivalsOn(date)
  const blessings = Array.from(
    new Set(
      festivals
        .map((festival) => FESTIVAL_BLESSINGS[festival])
        .filter(Boolean),
    ),
  )
  if (blessings.length > 0) return blessings.join(' ')
  return '辛苦了，早些休息。'
}
