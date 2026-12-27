import type { SquadAct, SquadMember, SquadRecap } from '@furball/shared';

/** Lines belong to a seat, not to a name. The first two carry the plot so
 * a pair can play the same script as a full table without missing the punchline. */
const editions = [
  {
    title: '全员提前下班',
    scenes: [
      [
        '早会的好消息',
        '周一九点，老板在群里发了四个字。',
        '提前下班！我去按电梯。',
        '先别按。他正在输入。',
        '我先把外卖地址从公司改回家。',
        '快截个图，他会撤回的。',
      ],
      [
        '两个字的补丁',
        '九点零一，群里又弹出一行。',
        '他说，提前下班……调研。',
        '我就知道，最费时间的是最后两个字。',
        '地址还能改回来吗？',
        '截图我存了。只截了第一行。',
      ],
      [
        '茶水间的民意',
        '午休，大家围着饮水机填问卷。',
        '第一题，几点走算提前？',
        '在老板说“还有个事”之前。',
        '第二题，回家之后还看不看群？',
        '这题我回家再答。',
      ],
      [
        '唯一的空会议室',
        '五点五十九分，手机收到一条会议邀请。',
        '六点整，讨论怎么少开会。',
        '地点是……电梯？',
        '会议室都满了。',
        '那我按一楼，给大家限个时。',
      ],
      [
        '一楼到了',
        '门开了。老板举着电脑，正准备进来。',
        '老板，调研结果出来了。',
        '全票通过，建议现在就试。',
        '外卖地址又得改了。',
        '这次我拍了合影，带时间的。',
      ],
    ],
    question: '如果电梯只剩十秒，你会对老板说什么？',
    closer: '电梯只开了二十秒，倒成了本周最有效的一场会。',
    awards: [
      ['行动派', '第一个冲向电梯，最后一个把建议说完。'],
      ['断句高手', '听见“提前下班”，还记得等下半句。'],
      ['行程规划师', '一份外卖，走完了通勤的全程。'],
      ['首席存档员', '每一个重要时刻，都留了证据。'],
    ],
  },
  {
    title: '消失的最后一页',
    scenes: [
      [
        '倒计时',
        '距离提案还有十分钟，投影上只剩一张白纸。',
        '我那页结论呢？昨晚两点还在。',
        '你打开的是最终版，还是最终版真的不改了？',
        '我这儿还有个最终版再忍一次。',
        '别急，我先把投影关了。',
      ],
      [
        '最后的修改者',
        '文件历史显示，最后一次编辑在凌晨两点零一。',
        '那会儿我在给猫开罐头。',
        '谁在键盘上？',
        '公司最近没招实习生吧？',
        '请一号嫌疑猫到会。',
      ],
      [
        '黑色背景',
        '大家把页面底色换成黑色，结论突然出现了。',
        '白字，白底。它还挺懂留白。',
        '最下面那串六是什么意思？',
        '那一串六是预算吗？',
        '看看有没有爪印。',
      ],
      [
        '意外的署名',
        '投影亮了，客户正好推门进来。',
        '原案是我们的，排版是猫的。',
        '那一长串六，是它给的评分。',
        '它还顺手把会缩短到六分钟。',
        '我负责记录它的创作过程。',
      ],
      [
        '新的甲方',
        '客户打开电脑，屏幕上一只柯基正趴在键盘上。',
        '您觉得这个方案怎么样？',
        '它刚刚把咱们的报价删了。',
        '它是不是还按了回车？',
        '完了，合同已经发过来了。',
      ],
    ],
    question: '这张白纸轮到你来讲，第一句会说什么？',
    closer: '两边各派了一位设计师。一个要罐头，一个要出门。',
    awards: [
      ['创意总监', '把误操作讲成了设计理念。'],
      ['文件侦探', '从几十个最终版里找到了关键一分钟。'],
      ['预算守门员', '没有让一长串六变成真报价。'],
      ['现场制片', '及时关掉了投影，又在最妙的时刻打开它。'],
    ],
  },
] as const;

export function squadPreset(members: SquadMember[], round = 1): { acts: SquadAct[]; recap: SquadRecap } {
  const script = editions[(round - 1) % editions.length];
  const acts = script.scenes.map(([title, intro, ...lines], i) => ({
    index: i + 1,
    title,
    beats: [
      { speakerUserId: 'narrator', speakerLabel: '旁白', line: intro },
      ...members.map((m, seat) => ({
        speakerUserId: m.userId,
        speakerLabel: m.displayName,
        line: lines[seat],
      })),
    ],
    realLifePrompt:
      i === 2 && members.length
        ? { targetUserId: members[round % members.length].userId, prompt: script.question }
        : undefined,
  }));
  const recap = {
    headline: script.title,
    closer: script.closer,
    awards: members.map((m, i) => ({
      userId: m.userId,
      label: script.awards[i][0],
      line: script.awards[i][1],
    })),
  };
  return { acts, recap };
}
