const app = {
  name: 'Luca',
  dogLabel: 'Luca dog',
} as const;

const action = {
  back: 'Go back',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  tryAgain: 'Try again',
  retry: 'Retry',
  done: 'Done',
  ok: 'OK',
  edit: 'Edit',
  delete: 'Delete',
  addTask: 'Add a task',
  more: 'More actions',
} as const;

const tab = {
  today: 'Today',
  calendar: 'Calendar',
  add: 'Add',
  addLabel: 'Add task',
  projects: 'Projects',
  settings: 'Settings',
} as const;

const toast = {
  checklistSaved: 'Checklist saved',
  saved: 'Changes saved',
  saveFailed: "Couldn't save change. Try again.",
  taskDeleted: 'Task deleted',
  projectDeleted: 'Project deleted',
  nextTask: 'Done. Next one is due {date}.',
} as const;

const today = {
  greeting: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
  openSettings: 'Open settings',
  search: 'Search tasks, notes...',
  clearSearch: 'Clear search',
  progress: {
    title: 'Daily tasks',
    headline: {
      none: 'No tasks for today',
      start: "Let's get started!",
      going: 'Making good progress!',
      almost: 'Your daily task almost done!',
      done: 'All done for today!',
    },
    view: 'View Task',
    viewCompleted: 'View completed',
    ringLabel: "{done} of {total} of today's tasks complete",
  },
  tasks: 'Tasks',
  seeAll: 'See all',
  seeAllLabel: 'See all tasks',
  updated: 'Updated {when}',
  empty: {
    tasks: 'No open tasks.',
    search: 'No matches.',
  },
  loading: 'Loading home',
  errorTitle: "Couldn't load home.",
  errorBody: 'Check your connection and try again.',
} as const;

const schedule = {
  title: 'Schedule',
  open: 'Open schedule',
  close: 'Close schedule',
  progress: '{done} of {total} complete',
  empty: 'No tasks due this day.',
  more: '{count} more. Open the schedule to see all.',
} as const;

const tasks = {
  title: 'All Tasks',
  count: '{count} tasks',
  countOne: '1 task',
  filterGroup: 'Filter tasks',
  filter: { all: 'All', todo: 'To do', in_progress: 'In progress', done: 'Done' },
  empty: {
    all: { title: 'No tasks yet.', body: 'Add your first task and decide whether to break it down.' },
    todo: { title: 'Nothing to do.', body: "Tasks you haven't started show up here." },
    in_progress: { title: 'Nothing in progress.', body: 'Start a checklist or tick a step to see tasks here.' },
    done: { title: 'Nothing done yet.', body: 'Tick a task or its checklist to finish it.' },
  },
  limitBanner: 'Showing the first 100 tasks. Finish or delete tasks to see the rest.',
  loading: 'Loading tasks',
  errorTitle: "Couldn't load tasks.",
  errorBody: 'Check your connection and try again.',
  group: { overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow', upcoming: 'Upcoming', noDate: 'No due date' },
  overdueMarker: 'Overdue',
} as const;

const task = {
  newTitle: 'New task',
  editTitle: 'Edit task',
  field: {
    title: 'Title',
    notes: 'Notes',
    notesPlaceholder: 'Optional details or context',
    dueDate: 'Due date',
    dueTime: 'Due time',
    noDueDate: 'No due date',
    noDueTime: 'No due time',
    timeNeedsDate: 'Add a due date first',
    priority: 'Priority',
    project: 'Project',
    clearDate: 'Clear due date',
    clearTime: 'Clear due time',
    repeat: 'Repeat',
    repeatHelp: 'Finishing this task creates the next one, counted from the day you finish.',
  },
  repeatNone: 'Never',
  repeat: {
    weekly: 'Every week',
    monthly: 'Every month',
    quarterly: 'Every 3 months',
    halfYearly: 'Every 6 months',
    yearly: 'Every year',
  },
  priority: { high: 'High', medium: 'Medium', low: 'Low' },
  status: { todo: 'To do', in_progress: 'In progress', done: 'Done' },
  projectNone: 'No project',
  addedTo: 'Added to {project}',
  save: 'Save task',
  saveChanges: 'Save changes',
  saving: 'Saving...',
  deleteAction: 'Delete task',
  deleteConfirm: {
    title: 'Delete this task?',
    body: "This removes the task and its checklist. This can't be undone.",
    confirm: 'Delete task',
  },
  discard: {
    title: 'Discard this task?',
    body: "Your changes won't be saved.",
    confirm: 'Discard',
    keep: 'Keep editing',
  },
  saveFailed: "Couldn't save task. Try again.",
  deleteFailed: "Couldn't delete the task. Try again.",
  notesOverLimit: 'Notes can be up to 1,000 characters.',
  dueDateInvalid: 'Pick a valid due date.',
  dueTimeInvalid: 'Pick a valid due time.',
  priorityInvalid: 'Choose High, Medium, or Low.',
  titleRequired: 'Add a title.',
  titleOverLimit: 'Titles can be up to 120 characters.',
  markComplete: 'Mark {title} complete',
  markIncomplete: 'Mark {title} not complete',
  cardLabel: '{title}, {priority} priority, {due}, {status}',
  noDue: 'no due date',
  due: 'due {date}',
  subtaskCount: '{done}/{total}',
  notFoundTitle: "We couldn't find that.",
  notFoundBody: 'It may have been removed.',
  loading: 'Loading task',
  errorTitle: "Couldn't load this task.",
  detail: {
    checklist: 'Checklist',
    progress: '{done} of {total} done',
    addSubtask: 'Add subtask',
    subtaskLimit: 'A task can hold up to 30 subtasks.',
    notesLabel: 'Notes',
    emptyChecklist: 'No steps yet. Add the first one.',
    progressLabel: 'Checklist progress',
    aiTitle: 'Need a starting point?',
    aiBody: 'Five quick questions. About two minutes.',
    aiCta: 'Break down with AI',
  },
} as const;

const picker = {
  today: 'Today',
  tomorrow: 'Tomorrow',
  nextWeek: 'Next week',
  confirm: 'Confirm',
  hour: 'Hour',
  minute: 'Minute',
  period: 'AM/PM',
} as const;

const ai = {
  offer: {
    title: 'Do you want to cut this task into subtasks?',
    body: 'Five quick questions. About two minutes. Your task stays as it is if you say no.',
    privacy: "Only this task's title, notes, and your answers are sent to AI when you tap Yes.",
    yes: 'Yes, break it down',
    no: 'No, keep it as is',
  },
  wizard: {
    step: 'Question {n} of 5',
    loadingQuestions: 'Writing quick questions...',
    loadingBreakdown: 'Building your checklist...',
    loadingBreakdownSub: 'Sorting the steps by priority.',
    customOption: 'Something else',
    customPlaceholder: 'Type a short answer',
    customHelper: 'Up to 120 characters',
    customRequired: 'Type an answer or pick an option.',
    next: 'Next',
    back: 'Back',
    build: 'Build my checklist',
    building: 'Building...',
    selectHint: 'Select one answer',
    saving: 'Saving your checklist...',
    offline: "You're offline. AI needs the internet. Your task is unchanged.",
    questionsError: {
      title: "Couldn't load the questions.",
      body: 'Your task is unchanged. Check your connection and try again.',
      back: 'Back to task',
    },
    breakdownError: {
      title: "Couldn't build your checklist.",
      body: 'Your task is unchanged. Try again in a moment.',
      back: 'Back to task',
    },
    saveError: {
      title: "Checklist ready, but it wasn't saved.",
      body: 'Your task is unchanged. Try saving the checklist again.',
      retry: 'Try again',
      discard: 'Discard',
    },
    closeConfirm: {
      title: 'Stop breaking down this task?',
      body: "Your answers won't be saved.",
      stop: 'Stop',
      keepGoing: 'Keep going',
    },
  },
} as const;

const subtask = {
  addTitle: 'Add subtask',
  editTitle: 'Edit subtask',
  field: { title: 'Step', priority: 'Priority', estimate: 'Estimate', estimateUnit: 'min' },
  estimateValue: '{minutes} min',
  decrease: 'Decrease estimate',
  increase: 'Increase estimate',
  moveUp: 'Move {title} up',
  moveDown: 'Move {title} down',
  moveBlockedTop: "Can't move higher in {priority} priority",
  moveBlockedBottom: "Can't move lower in {priority} priority",
  movedUp: 'Moved {title} up',
  movedDown: 'Moved {title} down',
  menu: 'More actions for {title}',
  menuEdit: 'Edit step',
  menuChangePriority: 'Change priority',
  menuDelete: 'Delete step',
  deleteConfirm: { title: 'Delete this step?', body: 'The rest of your checklist stays as it is.' },
  markDone: 'Mark {title} done',
  done: 'Done',
  titleRequired: 'Add a step title.',
  titleOverLimit: 'Steps can be up to 120 characters.',
  estimateRange: 'Use 5 to 480 minutes.',
} as const;

const projects = {
  title: 'Projects',
  new: 'New project',
  emptyTitle: 'No projects yet.',
  emptyBody: 'Group related tasks into a simple project.',
  cardCount: '{done} of {total} tasks done',
  cardLabel: '{name}, {done} of {total} tasks done',
  loading: 'Loading projects',
  errorTitle: "Couldn't load projects.",
  errorBody: 'Check your connection and try again.',
  countsNote: 'Task counts show for the first 20 projects. Open a project to see its progress.',
  limit: "You've reached 100 projects. Delete one to add another.",
  countPending: 'Open to see progress',
} as const;

const project = {
  tasksProgress: '{done} of {total} tasks done',
  emptyTitle: 'No tasks in this project yet.',
  emptyBody: 'Add a task and it will be grouped here.',
  editorNewTitle: 'New project',
  editorRenameTitle: 'Edit project',
  editorName: 'Project name',
  editorCreate: 'Create project',
  editorSave: 'Save changes',
  editor: {
    nameRequired: 'Enter a project name.',
    nameOverLimit: 'Project names can be up to 60 characters.',
  },
  discard: { title: 'Discard this project?', body: "Your changes won't be saved." },
  deleteTitle: 'Delete this project?',
  deleteBody: "Tasks in this project will be kept without a project. This can't be undone.",
  deleteConfirm: 'Delete project',
  deleteFailed: "Couldn't delete the project. Try again.",
  renameAction: 'Edit project',
  saveFailed: "Couldn't save the project. Try again.",
  pickerTitle: 'Choose a project',
  loading: 'Loading project',
  errorTitle: "Couldn't load this project.",
} as const;

const calendar = {
  title: 'Calendar',
  today: 'Today',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  anytime: 'Anytime',
  cellTasks: '{date}: {count} tasks due',
  cellOneTask: '{date}: 1 task due',
  cellNone: '{date}: no tasks due',
  todayHint: 'Today',
  emptyTitle: 'No tasks due this day.',
  emptyBody: 'Add a task for {date}.',
  emptyCta: 'Add task',
  loading: 'Loading calendar',
  errorTitle: "Couldn't load this month.",
  errorBody: 'Check your connection and try again.',
  monthLoading: 'Loading tasks for {month}',
  limit: 'This month has more than 300 tasks. Some dots may be incomplete.',
} as const;

const settings = {
  title: 'Settings',
  profile: 'Profile',
  editName: 'Edit name',
  nameLabel: 'Display name',
  nameSaved: 'Name updated',
  nameFailed: "Couldn't update your name. Try again.",
  appearance: 'Appearance',
  theme: 'Theme',
  themeOptions: { system: 'System', light: 'Light', dark: 'Dark' },
  themeHelper: 'System follows your phone setting.',
  notifications: {
    title: 'Notifications',
    toggle: 'Task reminders',
    on: 'You get a notification when a task with a due time is due.',
    off: 'Turn on to get a notification when a task with a due time is due.',
    blocked: 'Notifications are blocked for Luca in your phone settings.',
    openSettings: 'Open phone settings',
    inexact: 'Your phone may deliver reminders a few minutes late.',
    allowExact: 'Allow exact times',
    test: 'Send test notification',
    testTitle: 'Luca reminders work',
    testBody: 'You will get one like this when a task is due.',
    failed: "Couldn't update reminders. Try again.",
    channel: 'Task reminders',
    due: 'Due now',
  },
  account: 'Account',
  signOut: 'Sign out',
  signingOut: 'Signing out...',
  deleteAccount: 'Delete account',
  about: 'About',
  version: 'Luca {version}',
  aiDataLink: 'How AI uses your data',
  privacyLink: 'Privacy',
  aiDataBody: [
    'AI only runs when you tap "Yes, break it down" on a task.',
    "Then this task's title, notes, priority, due date, and your five answers are sent through Luca's server to the AI service to write questions and a checklist.",
    "Nothing is sent when you say no. Luca doesn't use your tasks to train AI, and the AI service doesn't keep them for Luca.",
  ],
  privacyBody: [
    'Luca stores your name, email, projects, and tasks in your own private space. Only you can read them.',
    'Reminders are scheduled on this phone. They are not sent through a server.',
    'Luca has no ads and no analytics. Deleting your account removes your data.',
  ],
  dev: {
    title: 'Developer tools',
    note: 'Only visible in development builds.',
    load: 'Load sample data',
    clear: 'Clear sample data',
    loaded: 'Sample data loaded',
    cleared: 'Sample data cleared',
    failed: "Couldn't update sample data. Try again.",
  },
} as const;

const deleteAccount = {
  title: 'Delete your Luca account?',
  bodyIntro: 'This permanently deletes:',
  items: ['Your profile, projects, and tasks', 'Your sign-in account'],
  irreversible: "This can't be undone.",
  confirm: 'Delete everything',
  cancel: 'Cancel',
  reauth: {
    title: "Confirm it's you",
    passwordBody: 'Enter your password to continue.',
    googleBody: 'Verify with Google to continue.',
    google: 'Verify with Google',
    password: 'Password',
    continue: 'Continue',
  },
  step: {
    firestore: 'Deleting tasks and projects',
    profile: 'Deleting profile',
    auth: 'Deleting sign-in account',
  },
  stepDone: '{step}: done',
  stepFailed: '{step}: failed',
  stepRunning: '{step}: in progress',
  stepWaiting: '{step}: waiting',
  firestoreFailed: "Couldn't delete your tasks. Try again.",
  authFailed: "Your data was deleted, but the sign-in account couldn't be removed. Try again.",
  success: 'Account deleted.',
  pending: 'Deleting your account...',
} as const;

const validationAll = {
  name: 'Enter a name of 1 to 80 characters.',
  email: 'Enter a valid email address.',
  password: 'Use 8 to 128 characters.',
  passwordMatch: "Passwords don't match.",
  emailInUse: 'An account already uses this email. Sign in instead.',
} as const;

const loadingCommon = { loading: 'Loading' } as const;

export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

const auth = {
  signIn: {
    title: 'I saved your spot!',
    subtitle: 'Log in and let’s fetch today’s tasks together.',
    submit: 'Log in',
    google: 'Continue with Google',
    forgot: 'Forgot password?',
    noAccount: 'New here?',
    createAccount: 'Create an account',
    pending: 'Signing in...',
    invalid: 'Email or password is incorrect.',
    googleCollision: 'An account already uses this email. Sign in with your password instead.',
    googleUnavailable: "Google sign-in isn't available right now. Try again later.",
    googleTimeout: 'Google sign-in took too long. Please try again.',
    googleNotSetUp: "Google sign-in isn't set up yet. Use your email and password.",
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    show: 'Show',
    hide: 'Hide',
    useEmail: 'Use email instead',
    hideEmail: 'Hide email login',
    dog: {
      pet: 'Pet the dog holding your checklist',
      hello: 'Woof! You’re back!',
      email: 'Ooh, who’s this?',
      password: 'I’m not looking, promise.',
      fetching: 'Yay! Fetching your tasks…',
      petted: ['Hehe, that tickles!', 'I missed you!', 'One more pat?'],
    },
  },
  register: {
    title: 'Create your account',
    subtitle: 'One account for your tasks and checklists.',
    name: 'Display name',
    email: 'Email',
    password: 'Password',
    passwordHelper: 'At least 8 characters',
    confirm: 'Confirm password',
    submit: 'Create account',
    hasAccount: 'Already have an account? Sign in',
  },
  forgot: {
    title: 'Reset your password',
    body: "Enter your email and we'll send a reset link if an account exists.",
    submit: 'Send reset link',
    sent: 'If an account exists for that email, a reset link is on its way.',
    back: 'Back to sign in',
  },
  profileError: {
    title: "Couldn't load your profile.",
  },
  loading: 'Loading Luca',
} as const;

const validation = validationAll;

const errors = {
  offlineForm: "You're offline. Connect to the internet and try again.",
  network: "Can't reach the server. Check your connection and try again.",
  tooMany: 'Too many attempts. Wait a few minutes and try again.',
  generic: 'Something went wrong. Try again in a moment.',
  permissionDenied: "You don't have access to this data.",
} as const;

export const copy = {
  app,
  action,
  tab,
  toast,
  today,
  schedule,
  tasks,
  task,
  picker,
  subtask,
  ai,
  deleteAccount,
  projects,
  project,
  calendar,
  auth,
  validation,
  errors,
  settings,
  common: loadingCommon,
} as const;

// Resolves a dotted copy key such as 'task.titleRequired' (returned by pure validators) to its text.
export function copyText(key: string): string {
  let node: unknown = copy;
  for (const part of key.split('.')) {
    node = node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined;
  }
  return typeof node === 'string' ? node : copy.errors.generic;
}
