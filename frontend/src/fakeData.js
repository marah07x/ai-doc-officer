export const fakeDepartments = [
  { id: 1, name_en: 'Quality', name_ar: 'الجودة' },
  { id: 2, name_en: 'Training', name_ar: 'التدريب' },
  { id: 3, name_en: 'Finance', name_ar: 'المالية' },
  { id: 4, name_en: 'Partnerships', name_ar: 'الشراكات' },
  { id: 5, name_en: 'Workshops', name_ar: 'المشاغل' },
  { id: 6, name_en: 'Human Resources', name_ar: 'الموارد البشرية' },
  { id: 7, name_en: 'Health and Safety', name_ar: null },
]

// The test users from roadmap page 6, an admin, and lina, who has no department.
export const fakeUsers = [
  { id: 1, username: 'sami', role: 'employee', department_id: 2 },
  { id: 2, username: 'mona', role: 'manager', department_id: 4 },
  { id: 3, username: 'fadi', role: 'employee', department_id: 3 },
  { id: 4, username: 'huda', role: 'employee', department_id: 1 },
  { id: 5, username: 'lina', role: 'employee', department_id: null },
  { id: 6, username: 'admin', role: 'admin', department_id: null },
]

// Made-up answers, in the same shape as the sample on roadmap pages 5 and 6.
// "label" and "question" are for the example switcher.
// "response" is what the backend would send.
export const fakeExamples = {
  normal: {
    label: 'Normal answer',
    question: 'Find the latest approved procurement procedure.',
    response: {
      answer:
        "Staff must collect three price offers and get the finance manager's approval [1].",
      found: true,
      citations: [
        {
          number: 1,
          document_id: 2,
          title: 'Procurement Procedure',
          status: 'approved',
          version: 2,
          date: '2026-03-01',
          page: 1,
          passage:
            'To buy equipment or services, staff must collect three price offers...',
        },
      ],
      conflict: false,
      other_versions: [
        {
          document_id: 3,
          title: 'Procurement Procedure',
          status: 'draft',
          version: 3,
          date: '2026-11-20',
        },
        {
          document_id: 1,
          title: 'Procurement Procedure',
          status: 'superseded',
          version: 1,
          date: '2025-02-10',
        },
      ],
      warnings: [],
    },
  },

  arabic: {
    label: 'Arabic answer',
    question: 'كم يوم إجازة لدي في السنة؟',
    response: {
      answer: 'لدى الموظف 21 يوم إجازة سنوية مدفوعة الأجر [1].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 10,
          title: 'سياسة الإجازات',
          status: 'approved',
          version: 1,
          date: '2026-01-15',
          page: 2,
          passage: 'يستحق كل موظف 21 يوم إجازة سنوية مدفوعة الأجر...',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },

  password: {
    label: 'Password answer',
    question: 'How often should I change my password?',
    response: {
      answer: 'Change your password every 90 days [1].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 50,
          title: 'IT Security Policy',
          status: 'approved',
          version: 1,
          date: '2026-01-20',
          page: 2,
          passage: 'All staff must change their password every 90 days...',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },

  formatted: {
    label: 'Headings, list and table',
    question: 'Explain the procurement steps and the limits.',
    response: {
      answer:
        '## How to buy something\nEvery purchase starts with a **written request** from the department [1]. The finance department checks it before anything is ordered.\n\nThere are three steps:\n1. Collect **three price offers** for the same items [1].\n2. Send them to finance with a short note:\n  - which offer you recommend\n  - why you recommend it\n3. Wait for the written approval [2].\n\n### Who approves\n| Amount | Approved by | Time |\n|---|---|---|\n| Up to 500 JOD | Department head | 2 days |\n| 500 to 5,000 JOD | Finance manager | 5 days |\n| More than 5,000 JOD | Director | 10 days |\n\nOrders **without approval** are not paid [2].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 2,
          title: 'Procurement Procedure',
          status: 'approved',
          version: 2,
          date: '2026-03-01',
          page: 1,
          passage:
            'Every purchase starts with a written request. Staff must collect three price offers...',
        },
        {
          number: 2,
          document_id: 61,
          title: 'Approval Limits',
          status: 'approved',
          version: 1,
          date: '2026-02-10',
          page: 3,
          passage: 'Orders without a written approval are not paid...',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },

  sixSources: {
    label: 'Six sources',
    question: 'What training do new staff get in 2027?',
    response: {
      answer:
        'New staff take four courses of two days each [1]. The departments send the names before the end of November [2].\n\nThe budget is 84,000 JOD [3]. The safety course must be finished in the first month [4]. In 2026, 46 of 50 new staff finished in time [5]. There is also a new course about archiving documents [6].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 70,
          title: 'Training Plan 2027',
          status: 'approved',
          version: 3,
          date: '2026-10-04',
          page: 2,
          passage:
            'The training plan for 2027 has four courses for new staff. Each course takes two days.',
        },
        {
          number: 2,
          document_id: 71,
          title: 'كتاب خطة التدريب',
          status: 'issued',
          version: 1,
          date: '2026-10-12',
          page: 1,
          passage:
            'نرجو من جميع الأقسام إرسال أسماء الموظفين المرشحين للدورات قبل نهاية شهر تشرين الثاني، مع ذكر المسمى الوظيفي لكل موظف.',
        },
        {
          number: 3,
          document_id: 72,
          title: 'Training Budget 2027',
          status: 'approved',
          version: 1,
          date: '2026-11-30',
          page: 1,
          passage:
            'The total training budget for 2027 is 84,000 JOD. It covers the trainers, the rooms and the printed material. Travel is paid from the budget of each department. A course can only start after the finance department has confirmed that there is enough money left for it in the same quarter.',
        },
        {
          number: 4,
          document_id: 73,
          title: 'Staff Handbook',
          status: 'approved',
          version: 5,
          date: '2026-01-20',
          page: 14,
          passage:
            'New staff must finish the safety course in their first month. The other courses must be finished in the first year. A manager can ask for more time when a department has too much work, but only in writing and before the course starts. The request goes to the training office, which answers within five working days. Staff who miss a course without a reason must take the next one, and their manager is told about it. The training office keeps a list of all courses and sends it to the managers every month.',
        },
        {
          number: 5,
          document_id: 74,
          title: 'Training Report',
          status: 'approved',
          version: 2,
          date: '2026-06-15',
          page: 3,
          passage:
            'In 2026, 46 of 50 new staff finished all their courses in time.',
        },
        {
          number: 6,
          document_id: 75,
          title: 'محضر اجتماع لجنة التدريب',
          status: 'approved',
          version: 1,
          date: '2026-09-02',
          page: 2,
          passage:
            'اتفقت اللجنة على إضافة دورة جديدة في أرشفة المستندات.',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },

  longAnswer: {
    label: 'Long Arabic answer',
    question: 'ما المطلوب للرد على كتاب معدات الورشة؟',
    response: {
      answer:
        'يطلب الكتاب IN-2026-004 بتاريخ 2026-03-01 ما يلي:\n1. إرسال قائمة المعدات المطلوبة للورشة مع عدد القطع من كل نوع، وتوضيح الغرض من استخدام كل منها [1].\n2. إرفاق ثلاثة عروض أسعار [2].\n3. الرد قبل 2026-03-15 [1].\n\nيرسل الرد إلى قسم المشتريات.',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 40,
          title: 'كتاب معدات الورشة IN-2026-004',
          status: 'issued',
          version: 1,
          date: '2026-03-01',
          page: 1,
          passage:
            'إشارة إلى الكتاب IN-2026-004 بتاريخ 2026-03-01، نرجو تزويدنا بقائمة المعدات المطلوبة للورشة مع عدد القطع من كل نوع، وتوضيح الغرض من استخدام كل منها، وبيان المعدات الموجودة حاليا وحالتها. كما نرجو تحديد اسم الشخص المسؤول عن المتابعة ورقم هاتفه. يجب أن يصل الرد قبل 2026-03-15 حتى نتمكن من إدراج الطلب في خطة الشراء. وفي حال وجود أي استفسار يرجى التواصل مع قسم المشتريات خلال ساعات الدوام الرسمي، مع ذكر رقم الكتاب في كل مراسلة.',
        },
        {
          number: 2,
          document_id: 2,
          title: 'Procurement Procedure',
          status: 'approved',
          version: 2,
          date: '2026-03-01',
          page: 1,
          passage:
            'To buy equipment or services, staff must collect three price offers from different suppliers. The offers must describe the same items, so that they can be compared fairly. Staff then send the offers to the finance department with a short note that explains which one they recommend and why. The finance manager reviews the offers and gives a written approval before any order is placed. Orders without this approval are not paid. Keep a copy of all offers with the order, together with the approval and the delivery note.',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },

  disagree: {
    label: 'Documents that disagree',
    question: 'What was agreed with Partner X?',
    response: {
      answer:
        'The documents give two different numbers. The agreement says 40 students [1], but the meeting notes say 30 students [2].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 20,
          title: 'Partner X Agreement',
          status: 'approved',
          version: 1,
          date: '2026-04-12',
          page: 1,
          passage: 'The centre will train 40 students from Partner X...',
        },
        {
          number: 2,
          document_id: 21,
          title: 'Partner X Meeting Notes',
          status: 'approved',
          version: 1,
          date: '2026-05-03',
          page: 1,
          passage: 'Both sides confirmed a group of 30 students...',
        },
      ],
      conflict: true,
      // Not in the backend yet, see BACKEND_REQUESTS.md.
      conflict_details: {
        kind: 'number',
        claims: [
          { citation: 1, value: '40', unit: 'students' },
          { citation: 2, value: '30', unit: 'students' },
        ],
      },
      other_versions: [],
      warnings: ['documents_disagree'],
    },
  },

  poorScan: {
    label: 'Poor scan',
    question: 'أين يمنع الوقوف؟',
    response: {
      answer: 'يمنع الوقوف أمام مدخل الطوارئ [1].',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 39,
          title: 'تعليمات الوقوف',
          status: 'approved',
          // The backend can send these when it does not know them.
          version: null,
          date: 'None',
          page: 1,
          // The spelling mistakes are on purpose, like a badly read scan.
          passage: 'يمنع الوقوڡ امام مدحل الطوارى...',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: ['low_quality_scan'],
    },
  },

  // The three below are like CAVT's own files. The backend adds the note at
  // the end of the answer itself, and sends the warning too.
  draft: {
    label: 'Draft (Word file)',
    question: 'How long is the trial period for new staff?',
    response: {
      answer:
        'The trial period for new staff is three months [1].\n\nNote: this answer comes from a draft that is not approved.',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 110,
          title: 'HR Policy',
          status: 'draft',
          version: null,
          version_label: '0.2',
          date: '2026-12-17',
          page: null, // a Word file has no page numbers
          passage:
            'HR Policy | 4. Trial period\nEvery new staff member has a trial period of three months.',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: ['draft_source'],
    },
  },

  draftArabic: {
    label: 'Arabic draft (Word file)',
    question: 'كم مدة فترة التجربة للموظف الجديد؟',
    response: {
      answer:
        'مدة فترة التجربة للموظف الجديد ثلاثة أشهر [1].\n\nملاحظة: هذه الإجابة من مسودة غير معتمدة.',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 111,
          title: 'سياسة الموارد البشرية',
          status: 'draft',
          version: null,
          version_label: '0.2',
          date: '2026-12-17',
          page: null,
          passage:
            'سياسة الموارد البشرية | 4. فترة التجربة\nيخضع كل موظف جديد لفترة تجربة مدتها ثلاثة أشهر.',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: ['draft_source'],
    },
  },

  notStated: {
    label: 'Approval not stated',
    question: 'How many levels does the qualifications framework have?',
    response: {
      answer:
        'The framework has ten levels [1].\n\nNote: the source does not state whether it is approved.',
      found: true,
      citations: [
        {
          number: 1,
          document_id: 112,
          title: 'Jordan National Qualifications Framework',
          status: 'unknown',
          version: null,
          version_label: null,
          date: 'None',
          page: 6,
          passage: 'The qualifications framework has ten levels...',
        },
      ],
      conflict: false,
      other_versions: [],
      warnings: ['status_not_stated'],
    },
  },

  aiUnavailable: {
    label: 'AI not available',
    question: 'Find the latest approved procurement procedure.',
    response: {
      answer: '',
      found: false,
      citations: [],
      conflict: false,
      other_versions: [],
      warnings: ['llm_unavailable'],
    },
  },

  notFound: {
    label: 'Not found',
    question: 'What is the training budget for 2027?',
    response: {
      answer: 'No answer was found in the documents.',
      found: false,
      citations: [],
      conflict: false,
      other_versions: [],
      warnings: [],
    },
  },
}

// All documents, with every one that the answers above use.
// Each row: id, title, status, and the id of its department. null = shared.
// Filing: only status "unknown" needs it.
export const fakeDocumentRows = [
  [1, 'Procurement Procedure', 'superseded', null],
  [2, 'Procurement Procedure', 'approved', null],
  [3, 'Procurement Procedure', 'draft', 3],
  [10, 'سياسة الإجازات', 'approved', null],
  [20, 'Partner X Agreement', 'approved', 4],
  [21, 'Partner X Meeting Notes', 'approved', 4],
  [39, 'تعليمات الوقوف', 'approved', null],
  [40, 'كتاب معدات الورشة IN-2026-004', 'issued', 5],
  [50, 'IT Security Policy', 'approved', null],
  [60, 'Training Budget 2027', 'approved', 3],
  [61, 'Approval Limits', 'approved', null],
  [70, 'Training Plan 2027', 'approved', 2],
  [71, 'كتاب خطة التدريب', 'issued', 2],
  [72, 'Training Budget 2027', 'approved', 2],
  [73, 'Staff Handbook', 'approved', null],
  [74, 'Training Report', 'approved', 2],
  [75, 'محضر اجتماع لجنة التدريب', 'approved', 2],
  [110, 'HR Policy', 'draft', 6],
  [111, 'سياسة الموارد البشرية', 'draft', 6],
  [112, 'Jordan National Qualifications Framework', 'unknown', 1],
  [201, 'Training Report, November 2026', 'unknown', 2],
  [202, 'محضر اجتماع الجودة', 'unknown', 1],
  [203, 'Note Without a Subject', 'unknown', null],
  [204, 'Parking Request', 'unknown', null],
  [205, 'Workshop Repair Form', 'unknown', 5],
]

// What suggest-folder returns for each document id.
// fakeBackend.js adds approval_id and status when there is a suggestion.
export const fakeSuggestions = {
  112: {
    suggestion: {
      category: 'Policy',
      department: 'Quality',
      folder: '/Quality/Policies',
      tags: ['qualifications', 'framework'],
      reason: 'The document describes the national qualifications framework.',
    },
    warnings: [],
  },
  201: {
    suggestion: {
      category: 'Report',
      department: 'Training',
      folder: '/Training/Reports',
      tags: ['training', 'report', '2026'],
      reason: 'The document reports the results of a training course.',
    },
    warnings: [],
  },
  202: {
    suggestion: {
      category: 'Minutes',
      department: 'Quality',
      folder: '/Quality/Minutes',
      tags: ['جودة', 'اجتماع'],
      reason: 'الوثيقة محضر اجتماع لقسم الجودة.',
    },
    warnings: [],
  },
  203: { suggestion: null, approval_id: null, warnings: ['no_clear_folder'] },
  204: {
    suggestion: null,
    approval_id: null,
    warnings: ['suggestion_not_in_guide'],
  },
  205: { suggestion: null, approval_id: null, warnings: ['llm_unavailable'] },
}

// Follow-up: what GET /follow-up returns.
export const fakeFollowUps = {
  normal: {
    label: 'Normal lists',
    response: {
      needs_follow_up: [
        {
          document_id: 301,
          ref: 'IN-2026-041',
          title: 'Request for Training Dates',
          date: '2026-12-01',
          days_waiting: 25,
          evidence: 'Please send us the training dates before the end of December.',
          replies: [],
        },
        {
          document_id: 302,
          ref: 'IN-2026-047',
          title: 'طلب معلومات عن الدورات',
          date: '2026-12-10',
          days_waiting: 16,
          evidence: 'نرجو تزويدنا بالمعلومات المطلوبة في أقرب وقت.',
          replies: [],
        },
      ],
      uncertain: [
        {
          document_id: 303,
          ref: 'IN-2026-038',
          title: 'Question About Equipment',
          date: '2026-11-18',
          days_waiting: null,
          evidence: null,
          replies: [
            { document_id: 310, ref: 'OUT-2026-052', date: '2026-11-25' },
          ],
        },
      ],
      answered: 6,
      information_only: 4,
      warnings: [],
    },
  },

  // Without the AI, the backend puts ALL incoming letters in uncertain,
  // even answered ones. The page must not show them.
  aiUnavailable: {
    label: 'AI not available',
    response: {
      needs_follow_up: [],
      uncertain: [
        {
          document_id: 301,
          ref: 'IN-2026-041',
          title: 'Request for Training Dates',
          date: '2026-12-01',
          days_waiting: null,
          evidence: null,
          replies: [],
        },
        {
          document_id: 304,
          ref: 'IN-2026-030',
          title: 'Answered Letter About Room Booking',
          date: '2026-11-02',
          days_waiting: null,
          evidence: null,
          replies: [
            { document_id: 311, ref: 'OUT-2026-044', date: '2026-11-05' },
          ],
        },
      ],
      answered: 0,
      information_only: 0,
      warnings: ['llm_unavailable'],
    },
  },
}
