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

const MEMORIAL_DAYS: Record<string, { name: string; line: string }> = {
  '9-3': {
    name: '中国人民抗日战争胜利纪念日',
    line: '铭记历史，吾辈自强。',
  },
  '9-30': { name: '烈士纪念日', line: '缅怀先烈，致敬英雄。' },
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
  const memorial =
    MEMORIAL_DAYS[`${date.getMonth() + 1}-${date.getDate()}`]
  if (memorial) {
    return `${displayName}，${period}好！今天是${memorial.name}，${memorial.line}`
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
