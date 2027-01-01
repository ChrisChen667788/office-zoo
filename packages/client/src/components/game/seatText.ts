import { ROLE_LABELS } from '../../constants/roles';
import { roomText } from './relationshipModel';

const roles: Record<string, [string, string, string]> = {
  villager_cat: ['Employee', '一般社員', '일반 사원'],
  detective_cat: ['HR director', '人事部長', '인사 이사'],
  medic_cat: ['Union rep', '組合代表', '노조 대표'],
  engineer_cat: ['Developer', '開発者', '개발자'],
  bodyguard_cat: ['Legal counsel', '法律顧問', '법률 고문'],
  medium_cat: ['Auditor', '内部監査役', '감사 담당'],
  vigilante_cat: ['Analyst', '分析担当', '분석가'],
  adventurer_cat: ['Sales ace', '営業エース', '영업 에이스'],
  mimic_cat: ['Intern', 'インターン', '인턴'],
  politician_cat: ['Veteran', '古株', '베테랑'],
  killer_dog: ['CEO', 'CEO', 'CEO'],
  spy_dog: ['Slide wizard', '資料の達人', '발표의 달인'],
  morphing_dog: ['Blame shifter', '責任転嫁の達人', '책임 전가왕'],
  ninja_dog: ['Downsizer', 'リストラ担当', '정리 해고 담당'],
  hypnotist_dog: ['Manipulator', '心理操作の達人', '심리 조종가'],
  bomber_dog: ['Overachiever', '競争の鬼', '경쟁광'],
  assassin_dog: ['Assassin', '暗殺者', '암살자'],
  silencer_dog: ['Moderator', '発言管理者', '발언 관리자'],
  jester: ['Slacker', 'サボり魔', '농땡이꾼'],
  phantom: ['Scapegoat', '身代わり', '희생양'],
  pigeon: ['No-show', 'ドタキャン王', '잠수왕'],
  lone_wolf: ['Lone wolf', '一匹狼', '외톨이'],
  lover: ['Office sweetheart', '社内恋人', '사내 연인'],
};
type Translate = ReturnType<typeof roomText>['t'];
export function seatRole(t: Translate, id: string) {
  if (!Object.hasOwn(roles, id)) return t('角色未公开', 'Role hidden', '役職非公開', '역할 비공개');
  return t(ROLE_LABELS[id], ...roles[id]);
}
export function joinError(t: Translate, reason?: string) {
  switch (reason) {
    case 'has_guest_role':
    case 'already_has_role':
      return t(
        '先退出嘉宾席，再换身份。',
        'Leave your guest role first.',
        'まずゲストを退出してください。',
        '먼저 게스트에서 나가세요.',
      );
    case 'role_taken':
    case 'seat_taken':
      return t(
        '已被选走，请换一个。',
        'Already taken. Pick another.',
        '選択済みです。別の候補を選んでください。',
        '이미 선택됐어요. 다른 자리를 골라 주세요.',
      );
    case 'seats_full':
      return t(
        '真人席已满，可以在场边观看。',
        'All human seats are taken. You can still watch.',
        '参加枠が埋まりました。観戦は続けられます。',
        '참여 인원이 가득 찼어요. 계속 관전할 수 있어요.',
      );
    case 'dead_player':
      return t(
        '该角色已离职，请换一个。',
        'That player is out. Pick another.',
        '退職済みです。別の候補を選んでください。',
        '퇴사한 캐릭터예요. 다른 자리를 골라 주세요.',
      );
    default:
      return t(
        '没能加入，请稍后再试。',
        'Could not join. Please retry.',
        '参加できません。もう一度お試しください。',
        '참여하지 못했어요. 다시 시도하세요.',
      );
  }
}
export function seatReceipt(t: Translate, kind: 'vote' | 'speech', reason?: string) {
  switch (reason) {
    case 'wrong_phase':
      return t(
        '还没到这一步，请看回合提示。',
        'Check the current turn.',
        '手番を確認してください。',
        '현재 차례를 확인하세요.',
      );
    case 'invalid_target':
      return t(
        '这位同事已不能选，请重新投票。',
        'That person is unavailable. Vote again.',
        'この人には投票できません。選び直してください。',
        '선택할 수 없어요. 다시 투표하세요.',
      );
    case 'already_spoken':
    case 'already_spoke':
      return t('本轮已发言。', 'You already spoke.', '発言済みです。', '이미 발언했어요.');
    case 'no_pending_vote':
    case 'no_pending_speech':
      return t(
        '本轮由 AI 代为完成，下轮再来。',
        'AI took this turn. Try next round.',
        '今回は AI が代行しました。',
        '이번 차례는 AI가 대신했어요.',
      );
    default:
      return kind === 'speech'
        ? t(
            '没能发出，草稿已保留。',
            'Not sent. Draft kept.',
            '送信できません。下書きを残しました。',
            '전송 실패. 초안을 유지했어요.',
          )
        : t(
            '投票未提交，请重试。',
            'Vote not sent. Try again.',
            '投票できません。もう一度お試しください。',
            '다시 투표하세요.',
          );
  }
}

const phases: Record<string, [string, string, string]> = {
  lobby: ['Lobby', '待機中', '대기실'],
  role_reveal: ['Roles', '配属', '역할 배정'],
  free_roam: ['At work', '勤務中', '근무 중'],
  meeting: ['All hands', '全体会議', '전체 회의'],
  discussion: ['Debate', '討論', '토론'],
  voting: ['Vote', '投票', '투표'],
  vote_result: ['Results', '投票結果', '투표 결과'],
  game_over: ['Wrap-up', '終局', '종료'],
};
export function phaseName(t: Translate, key: string, zh: string) {
  return Object.hasOwn(phases, key) ? t(zh, ...phases[key]) : zh;
}
