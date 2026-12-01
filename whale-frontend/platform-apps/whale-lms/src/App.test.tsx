// 学习应用语言回归：英文态逐页断言零中文，并验证切语言后文案即时跟随。
//
// 三条口径（与党政工会一致）：
// 1. 取数全打桩、夹具值一律英文——后端原样返回的枚举名若写成中文，会被误判成
//    界面写死中文（本应用的枚举走 labelKey 前端翻译，但员工/讲师等自由文本来自后端）。
// 2. 每个页面都给一行数据：空列表只验证得到表头，验证不到状态 Tag、操作按钮这些
//    真正容易漏翻的地方。
// 3. 断言同时扫 textContent 与 placeholder/title/aria-label/alt——只扫文本会漏掉
//    不在 textContent 里的可见文案。

import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { App as AntdApp } from 'antd';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PLATFORM_USER_KEY, UI_LANG_STORAGE_KEY } from '@bluewhale/whale-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LmsLayout from './layout/LmsLayout';
import AnalyticsPage from './pages/AnalyticsPage';
import CertificateListPage from './pages/CertificateListPage';
import CertTemplatePage from './pages/CertTemplatePage';
import CourseDetailPage from './pages/CourseDetailPage';
import CourseListPage from './pages/CourseListPage';
import CreditPage from './pages/CreditPage';
import ExamAttemptPage from './pages/ExamAttemptPage';
import ExamListPage from './pages/ExamListPage';
import GradePage from './pages/GradePage';
import IntegrationPage from './pages/IntegrationPage';
import MyCertificatePage from './pages/MyCertificatePage';
import MyCreditPage from './pages/MyCreditPage';
import MyExamPage from './pages/MyExamPage';
import MyLearningPage from './pages/MyLearningPage';
import PaperDetailPage from './pages/PaperDetailPage';
import PaperListPage from './pages/PaperListPage';
import QuestionListPage from './pages/QuestionListPage';
import TrainingClassDetailPage from './pages/TrainingClassDetailPage';
import TrainingClassListPage from './pages/TrainingClassListPage';
import { I18nProvider as Provider, AntdLocaleProvider as LocaleProvider, useI18n } from './i18n';
import * as analyticsApi from './api/analytics';
import * as certApi from './api/cert';
import * as courseApi from './api/course';
import * as creditApi from './api/credit';
import * as examApi from './api/exam';
import * as integrationApi from './api/integration';
import * as paperApi from './api/paper';
import * as questionApi from './api/question';
import * as trainingApi from './api/training';

const CJK = /[\u4e00-\u9fff]/;

/**
 * 接口层整体打桩：工厂从真实模块取键名，新增接口自动纳入，
 * 不会因为漏写一个 vi.fn() 在运行期炸成 TypeError（那不是文案问题，会掩盖文案问题）。
 */
function autoMock(actual: object): Record<string, unknown> {
  const mocked: Record<string, unknown> = {};
  Object.entries(actual).forEach(([key, value]) => {
    mocked[key] = typeof value === 'function' ? vi.fn() : value;
  });
  return mocked;
}

vi.mock('./api/analytics', async (importOriginal) =>
  autoMock(await importOriginal<typeof analyticsApi>()),
);
vi.mock('./api/cert', async (importOriginal) => autoMock(await importOriginal<typeof certApi>()));
vi.mock('./api/course', async (importOriginal) =>
  autoMock(await importOriginal<typeof courseApi>()),
);
vi.mock('./api/credit', async (importOriginal) =>
  autoMock(await importOriginal<typeof creditApi>()),
);
vi.mock('./api/exam', async (importOriginal) => autoMock(await importOriginal<typeof examApi>()));
vi.mock('./api/integration', async (importOriginal) =>
  autoMock(await importOriginal<typeof integrationApi>()),
);
vi.mock('./api/paper', async (importOriginal) => autoMock(await importOriginal<typeof paperApi>()));
vi.mock('./api/question', async (importOriginal) =>
  autoMock(await importOriginal<typeof questionApi>()),
);
vi.mock('./api/training', async (importOriginal) =>
  autoMock(await importOriginal<typeof trainingApi>()),
);

/** 全部学习域权限：菜单与按钮都渲染出来，才扫得到它们的文案 */
const PERMISSIONS = [
  'sys:lms:analytics:export',
  'sys:lms:analytics:refresh',
  'sys:lms:attempt:start',
  'sys:lms:attempt:submit',
  'sys:lms:cert:issue',
  'sys:lms:cert:mine',
  'sys:lms:cert:revoke',
  'sys:lms:cert:template',
  'sys:lms:chapter:manage',
  'sys:lms:course:create',
  'sys:lms:course:delete',
  'sys:lms:course:status',
  'sys:lms:credit:manage',
  'sys:lms:exam:create',
  'sys:lms:exam:delete',
  'sys:lms:exam:publish',
  'sys:lms:grade:submit',
  'sys:lms:learning:enroll',
  'sys:lms:learning:progress',
  'sys:lms:member:manage',
  'sys:lms:paper:create',
  'sys:lms:paper:delete',
  'sys:lms:paper:publish',
  'sys:lms:paper:update',
  'sys:lms:question:create',
  'sys:lms:question:delete',
  'sys:lms:question:update',
  'sys:lms:training:assign',
  'sys:lms:training:checkin',
  'sys:lms:training:checkin:manage',
  'sys:lms:training:completion',
  'sys:lms:training:create',
  'sys:lms:training:delete',
  'sys:lms:training:hours',
  'sys:lms:training:session',
  'sys:lms:training:status',
  'sys:lms:urge:manage',
  'sys:lms:ware:manage',
];

/** 分页信封 */
const page = <T,>(records: T[]) => ({ records, total: records.length, current: 1, size: 10 });

const course = {
  id: 1,
  courseCode: 'CRS-0001',
  title: 'Onboarding basics',
  category: 'Onboarding',
  description: 'What every new hire needs in week one',
  lecturer: 'QA Lecturer',
  status: 'PUBLISHED',
  createTime: '2026-11-01T09:00:00',
};

const courseDetail = {
  course,
  chapters: [
    {
      id: 11,
      title: 'Chapter one',
      sortNo: 1,
      remark: null,
      wares: [{ id: 111, name: 'Intro video', wareType: 'VIDEO', sortNo: 1 }],
    },
  ],
  chapterCount: 1,
};

const trainingClass = {
  id: 2,
  classCode: 'TC-0001',
  title: 'Safety training',
  courseId: 1,
  mode: 'OFFLINE',
  lecturer: 'QA Lecturer',
  startDate: '2026-11-10',
  endDate: '2026-11-12',
  location: 'Room 301',
  capacity: 30,
  status: 'PUBLISHED',
  remark: null,
  assignedCount: 5,
  sessionCount: 1,
  createTime: '2026-11-01T09:00:00',
};

const trainingDetail = {
  ...trainingClass,
  sessions: [
    {
      id: 21,
      sessionNo: 1,
      title: 'Session one',
      startTime: '2026-11-10T09:00:00',
      endTime: '2026-11-10T12:00:00',
      location: 'Room 301',
      lecturer: 'QA Lecturer',
      hours: 3,
    },
  ],
  checkinCount: 4,
  totalHours: 3,
};

const question = {
  id: 3,
  questionCode: 'Q-0001',
  category: 'Safety',
  type: 'SINGLE',
  difficulty: 'EASY',
  tags: ['basics'],
  stem: 'What is the first step on site?',
  standardAnswer: 'A',
  analysis: null,
  defaultScore: 5,
  status: 'ACTIVE',
  options: [
    { optionKey: 'A', content: 'Wear a helmet', correct: true, sortNo: 1 },
    { optionKey: 'B', content: 'Start working', correct: false, sortNo: 2 },
  ],
  createTime: '2026-11-01T09:00:00',
};

const paper = {
  id: 4,
  paperCode: 'PPR-0001',
  title: 'Practice paper',
  courseId: 1,
  durationMinutes: 60,
  totalScore: 100,
  passScore: 60,
  questionCount: 1,
  seed: 'seed-1',
  status: 'DRAFT',
  remark: null,
  createTime: '2026-11-01T09:00:00',
};

const paperDetail = {
  ...paper,
  ruleConfig: null,
  questions: [
    {
      questionId: 3,
      questionCode: 'Q-0001',
      type: 'SINGLE',
      stem: 'What is the first step on site?',
      score: 5,
      sortNo: 1,
      source: 'MANUAL',
    },
  ],
};

const exam = {
  id: 5,
  examCode: 'EXM-0001',
  title: 'Safety exam',
  paperId: 4,
  paperTitle: 'Practice paper',
  paperTotalScore: 100,
  courseId: 1,
  startTime: '2026-11-20T09:00:00',
  endTime: '2026-11-20T11:00:00',
  durationMinutes: 60,
  maxAttempts: 2,
  shuffle: false,
  passScore: 60,
  switchLimit: 3,
  status: 'PUBLISHED',
  remark: null,
  createTime: '2026-11-01T09:00:00',
};

const attemptPaper = {
  attemptId: 6,
  examId: 5,
  examTitle: 'Safety exam',
  paperId: 4,
  durationMinutes: 60,
  startedAt: '2026-11-20T09:00:00',
  deadlineAt: '2026-11-20T10:00:00',
  submittedAt: '2026-11-20T09:40:00',
  status: 'GRADED',
  remainingSeconds: 0,
  totalScore: 100,
  passScore: 60,
  shuffle: false,
  questions: [
    {
      questionId: 3,
      type: 'SINGLE',
      stem: 'What is the first step on site?',
      score: 5,
      sortNo: 1,
      answer: 'A',
      options: [
        { optionKey: 'A', content: 'Wear a helmet' },
        { optionKey: 'B', content: 'Start working' },
      ],
    },
  ],
};

const attemptResult = {
  attemptId: 6,
  examId: 5,
  examTitle: 'Safety exam',
  attemptNo: 1,
  status: 'GRADED',
  objectiveScore: 5,
  subjectiveScore: 0,
  totalScore: 5,
  passScore: 60,
  passed: false,
  submittedAt: '2026-11-20T09:40:00',
  pendingGrade: false,
  scoreVersion: 1,
  questions: [
    {
      questionId: 3,
      type: 'SINGLE',
      stem: 'What is the first step on site?',
      maxScore: 5,
      score: 5,
      answer: 'A',
      correct: true,
      graded: true,
    },
  ],
};

const attempt = {
  id: 6,
  examId: 5,
  examTitle: 'Safety exam',
  paperId: 4,
  userId: 1,
  username: 'QA Learner',
  attemptNo: 1,
  startedAt: '2026-11-20T09:00:00',
  deadlineAt: '2026-11-20T10:00:00',
  submittedAt: '2026-11-20T09:40:00',
  status: 'GRADED',
  objectiveScore: 5,
  subjectiveScore: 0,
  totalScore: 5,
  passed: false,
  switchCount: 0,
  pendingGradeCount: 0,
};

const score = {
  id: 61,
  attemptId: 6,
  examId: 5,
  examTitle: 'Safety exam',
  userId: 1,
  versionNo: 1,
  objectiveScore: 5,
  subjectiveScore: 0,
  totalScore: 5,
  passed: false,
  gradedBy: 1,
  gradedAt: '2026-11-21T09:00:00',
  remark: null,
};

const template = {
  id: 7,
  templateCode: 'TPL-0001',
  name: 'Safety certificate',
  category: 'Safety',
  issueBasis: 'EXAM',
  validMonths: 24,
  longTerm: false,
  certPrefix: 'SAFE',
  content: null,
  status: 'ENABLED',
  remark: null,
  createTime: '2026-11-01T09:00:00',
  updateTime: '2026-11-02T09:00:00',
};

const certificate = {
  id: 8,
  certNo: 'CERT-0001',
  templateId: 7,
  templateName: 'Safety certificate',
  category: 'Safety',
  userId: 1,
  username: 'QA Learner',
  sourceType: 'EXAM',
  sourceId: 5,
  sourceTitle: 'Safety exam',
  issueYear: 2026,
  seqNo: 1,
  issuedAt: '2026-11-21T09:00:00',
  validFrom: '2026-11-21',
  validTo: '2028-11-21',
  longTerm: false,
  status: 'ACTIVE',
  expired: false,
  revokedAt: null,
  revokedBy: null,
  revokeReason: null,
  renewFromId: 0,
  remark: null,
};

const creditRule = {
  id: 9,
  ruleCode: 'CR-0001',
  name: 'Course completion credit',
  sourceType: 'COURSE',
  matchId: 0,
  matchAll: true,
  credit: 2,
  status: 'ENABLED',
  remark: null,
  createTime: '2026-11-01T09:00:00',
  updateTime: '2026-11-02T09:00:00',
};

const creditLedger = {
  id: 10,
  userId: 1,
  username: 'QA Learner',
  sourceType: 'COURSE',
  sourceId: 1,
  ruleCode: 'CR-0001',
  credit: 2,
  occurredAt: '2026-11-05T09:00:00',
  periodYear: 2026,
  recordedBy: 1,
  remark: null,
};

const creditSummary = {
  userId: 1,
  periodYear: 2026,
  totalCredit: 2,
  items: [{ sourceType: 'COURSE', credit: 2, count: 1 }],
};

const member = {
  id: 12,
  employeeNo: 'E-0001',
  userId: 1,
  name: 'QA Member',
  orgCode: 'ORG-01',
  position: 'Engineer',
  status: 'ACTIVE',
  hireDate: '2020-01-01',
  leaveDate: null,
  lastSyncedAt: '2026-11-25T09:00:00',
  urgeable: true,
};

const notifyLog = {
  id: 13,
  scene: 'URGE',
  idempotencyKey: 'urge-20261125-2',
  bizType: 'TRAINING_CLASS',
  bizId: 2,
  userId: 1,
  templateCode: 'LMS_URGE',
  title: 'Finish your assigned training',
  channel: 'INBOX',
  sendStatus: 'SENT',
  failReason: null,
  sentAt: '2026-11-25T09:00:00',
};

const urgeRun = {
  day: '2026-11-25',
  scannedClasses: 3,
  urgentClasses: 1,
  notified: 5,
  skippedOffboard: 1,
  skippedUnrecorded: 1,
  failedClasses: 0,
  items: [
    {
      classId: 2,
      classCode: 'TC-0001',
      className: 'Safety training',
      pendingCount: 5,
      notified: 5,
      skippedOffboard: 1,
      skippedUnrecorded: 1,
      error: null,
    },
  ],
};

const overview = {
  statDate: '2026-11-25',
  scopeType: 'TENANT',
  scopeName: 'All employees',
  memberTotal: 120,
  learnerTotal: 80,
  coverageRate: 66.7,
  learnerCompleted: 50,
  completionRate: 62.5,
  examTakerTotal: 40,
  examPassedTotal: 30,
  passRate: 75,
  creditTotal: 260,
  creditEarners: 60,
  creditDistribution: [{ label: '0-5', earners: 30 }],
  live: false,
  trend: [
    {
      statDate: '2026-11-24',
      scopeType: 'TENANT',
      scopeName: 'All employees',
      memberTotal: 120,
      learnerTotal: 78,
      coverageRate: 65,
      learnerCompleted: 48,
      completionRate: 61.5,
      examTakerTotal: 38,
      examPassedTotal: 28,
      passRate: 73.7,
      creditTotal: 250,
      creditEarners: 58,
      computedAt: '2026-11-24T23:00:00',
    },
  ],
};

const enrollment = {
  id: 14,
  courseId: 1,
  courseTitle: 'Onboarding basics',
  courseStatus: 'PUBLISHED',
  enrolledAt: '2026-11-05T09:00:00',
  overallPercent: 50,
  chapters: [{ chapterId: 11, chapterTitle: 'Chapter one', percent: 50 }],
};

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'en-US');
  window.localStorage.setItem(
    PLATFORM_USER_KEY,
    JSON.stringify({ userId: 1, username: 'qa', nickname: 'QA', permissions: PERMISSIONS }),
  );

  // 默认值：所有接口先给空数组，避免某个页面未显式声明时拿到 undefined 直接崩
  [
    analyticsApi,
    certApi,
    courseApi,
    creditApi,
    examApi,
    integrationApi,
    paperApi,
    questionApi,
    trainingApi,
  ].forEach((module) => {
    Object.values(module).forEach((value) => {
      if (typeof value === 'function' && 'mockResolvedValue' in value) {
        vi.mocked(value).mockResolvedValue([] as never);
      }
    });
  });

  vi.mocked(courseApi.pageCourses).mockResolvedValue(page([course]) as never);
  vi.mocked(courseApi.courseDetail).mockResolvedValue(courseDetail as never);
  vi.mocked(courseApi.myEnrollments).mockResolvedValue(page([enrollment]) as never);
  vi.mocked(trainingApi.pageTrainingClasses).mockResolvedValue(page([trainingClass]) as never);
  vi.mocked(trainingApi.trainingClassDetail).mockResolvedValue(trainingDetail as never);
  vi.mocked(trainingApi.lecturerHours).mockResolvedValue([] as never);
  vi.mocked(trainingApi.listCheckins).mockResolvedValue([] as never);
  vi.mocked(trainingApi.trainingCompletion).mockResolvedValue({
    classId: 2,
    total: 5,
    completed: 2,
    completionRate: 40,
    items: [],
  } as never);
  vi.mocked(questionApi.pageQuestions).mockResolvedValue(page([question]) as never);
  vi.mocked(paperApi.pagePapers).mockResolvedValue(page([paper]) as never);
  vi.mocked(paperApi.paperDetail).mockResolvedValue(paperDetail as never);
  vi.mocked(examApi.pageExams).mockResolvedValue(page([exam]) as never);
  vi.mocked(examApi.attemptPaper).mockResolvedValue(attemptPaper as never);
  vi.mocked(examApi.attemptResult).mockResolvedValue(attemptResult as never);
  vi.mocked(examApi.myAttempts).mockResolvedValue(page([attempt]) as never);
  vi.mocked(examApi.myScores).mockResolvedValue(page([score]) as never);
  vi.mocked(examApi.pendingGrades).mockResolvedValue(page([attempt]) as never);
  vi.mocked(certApi.pageCertTemplates).mockResolvedValue(page([template]) as never);
  vi.mocked(certApi.pageCertificates).mockResolvedValue(page([certificate]) as never);
  vi.mocked(certApi.myCertificates).mockResolvedValue(page([certificate]) as never);
  vi.mocked(creditApi.pageCreditRules).mockResolvedValue(page([creditRule]) as never);
  vi.mocked(creditApi.pageCredits).mockResolvedValue(page([creditLedger]) as never);
  vi.mocked(creditApi.myCredits).mockResolvedValue(page([creditLedger]) as never);
  vi.mocked(creditApi.creditSummary).mockResolvedValue(creditSummary as never);
  vi.mocked(integrationApi.pageMembers).mockResolvedValue(page([member]) as never);
  vi.mocked(integrationApi.pageNotifyLogs).mockResolvedValue(page([notifyLog]) as never);
  vi.mocked(integrationApi.runUrge).mockResolvedValue(urgeRun as never);
  vi.mocked(integrationApi.leaveConflicts).mockResolvedValue([] as never);
  vi.mocked(analyticsApi.getOverview).mockResolvedValue(overview as never);
  vi.mocked(analyticsApi.pageSnapshots).mockResolvedValue(page(overview.trend) as never);
});

/** 语言切换按钮：文案保持英文，避免测试控件自身把零中文断言染红 */
function LangSwitch() {
  const { language, setLanguage } = useI18n();
  return (
    <button
      type="button"
      data-testid="lang-switch"
      onClick={() => setLanguage(language === 'en-US' ? 'zh-CN' : 'en-US')}
    >
      Switch language
    </button>
  );
}

/** 逐页渲染：把页面挂到带初始路由的 MemoryRouter */
function renderPage(path: string, element: ReactNode, pattern = path) {
  return render(
    <Provider>
      <LocaleProvider>
        <AntdApp>
          <LangSwitch />
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path={pattern} element={element} />
            </Routes>
          </MemoryRouter>
        </AntdApp>
      </LocaleProvider>
    </Provider>,
  );
}

/** 断言整页（含属性）零中文 */
function expectNoChinese(): void {
  expect(document.body.textContent ?? '').not.toMatch(CJK);
  const attributes = ['placeholder', 'title', 'aria-label', 'alt'];
  document.body.querySelectorAll('*').forEach((element) => {
    attributes.forEach((name) => {
      const value = element.getAttribute(name);
      if (value) {
        expect(value, `${name} 属性含中文`).not.toMatch(CJK);
      }
    });
  });
}

describe('whale-lms 语言回归', () => {
  // 每行：路由 / 路由模式 / 页面锚点文案（英文）/ 数据行锚点（证明夹具真渲染出来了）/ 元素
  // 数据行锚点允许正则：有些列会把序号与内容渲染进同一个文本节点（如「1. 题干」）。
  const pages: Array<[string, string, string, string | RegExp, ReactNode]> = [
    ['/course', '/course', 'Course name', 'CRS-0001', <CourseListPage />],
    [
      '/course/1',
      '/course/:id',
      'Chapters and materials (1)',
      'Onboarding basics',
      <CourseDetailPage />,
    ],
    ['/training', '/training', 'Class name', 'TC-0001', <TrainingClassListPage />],
    ['/training/2', '/training/:id', 'Sessions', 'Safety training', <TrainingClassDetailPage />],
    ['/question', '/question', 'Stem', 'Q-0001', <QuestionListPage />],
    ['/paper', '/paper', 'Paper name', 'PPR-0001', <PaperListPage />],
    ['/paper/4', '/paper/:id', 'Question list', 'PPR-0001', <PaperDetailPage />],
    ['/exam', '/exam', 'Exam name', 'EXM-0001', <ExamListPage />],
    [
      '/attempt/6',
      '/attempt/:attemptId',
      'Answer details',
      /first step on site/,
      <ExamAttemptPage />,
    ],
    [
      '/grade',
      '/grade',
      'Awaiting grading (submitted with subjective questions)',
      'QA Learner',
      <GradePage />,
    ],
    ['/my-exam', '/my-exam', 'My attempts', 'Safety exam', <MyExamPage />],
    ['/cert', '/cert', 'Certificate name', 'TPL-0001', <CertTemplatePage />],
    ['/certificate', '/certificate', 'Certificate no.', 'CERT-0001', <CertificateListPage />],
    ['/my-cert', '/my-cert', 'My certificates', 'No.: CERT-0001', <MyCertificatePage />],
    ['/credit', '/credit', 'Credit rules', 'CR-0001', <CreditPage />],
    ['/my-credit', '/my-credit', 'My credits', 'CR-0001', <MyCreditPage />],
    ['/integration', '/integration', 'Employee snapshot', 'E-0001', <IntegrationPage />],
    ['/analytics', '/analytics', 'Headcount', 'All employees', <AnalyticsPage />],
    ['/my', '/my', 'My learning', 'Onboarding basics', <MyLearningPage />],
  ];

  it('中文态显示中文文案（确认 Provider 生效）', async () => {
    window.localStorage.setItem(UI_LANG_STORAGE_KEY, 'zh-CN');
    renderPage('/course', <CourseListPage />);
    expect(await screen.findByText('课程名称')).toBeTruthy();
  });

  it.each(pages)('英文态零中文：%s', async (path, pattern, anchor, row, element) => {
    renderPage(path, element, pattern);
    expect((await screen.findAllByText(anchor)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(row)).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：学分台账页签', async () => {
    renderPage('/credit', <CreditPage />);
    fireEvent.click(await screen.findByText('Credit ledger'));
    expect(await screen.findByText('QA Learner')).toBeTruthy();
    expectNoChinese();
  });

  it('英文态零中文：我的成绩页签', async () => {
    renderPage('/my-exam', <MyExamPage />);
    fireEvent.click(await screen.findByText('My scores'));
    // 我的成绩与我的作答两张表同时在 DOM 里，同名考试会出现多次
    expect((await screen.findAllByText('Safety exam')).length).toBeGreaterThan(0);
    expectNoChinese();
  });

  it('英文态零中文：通知投递与催办页签', async () => {
    renderPage('/integration', <IntegrationPage />);
    fireEvent.click(await screen.findByText('Notification log'));
    expect(await screen.findByText('Finish your assigned training')).toBeTruthy();
    expectNoChinese();

    fireEvent.click(await screen.findByText('Reminders & conflicts'));
    expect(await screen.findByPlaceholderText('Training class ID')).toBeTruthy();
    expectNoChinese();
  });

  it('外壳菜单文案随语言切换', async () => {
    render(
      <Provider>
        <LocaleProvider>
          <AntdApp>
            <LangSwitch />
            <MemoryRouter initialEntries={['/course']}>
              <Routes>
                <Route element={<LmsLayout />}>
                  <Route path="course" element={<CourseListPage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AntdApp>
        </LocaleProvider>
      </Provider>,
    );
    expect(await screen.findByText('Learning & Exams')).toBeTruthy();
    expect(screen.getAllByText('Courses').length).toBeGreaterThan(0);
    expectNoChinese();

    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('学习培训考试')).toBeTruthy();
    expect(screen.getAllByText('课程管理').length).toBeGreaterThan(0);
  });

  it('切换语言后页面文案即时跟随', async () => {
    renderPage('/paper', <PaperListPage />);
    expect(await screen.findByText('Paper name')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('试卷名称')).toBeTruthy();
    fireEvent.click(screen.getByTestId('lang-switch'));
    expect(await screen.findByText('Paper name')).toBeTruthy();
  });
});
