import React, { useState, useEffect, useMemo, useRef, createContext, useContext } from 'react';
import {
  LayoutDashboard,
  Receipt,
  PieChart as PieChartIcon,
  Users,
  Settings,
  Plus,
  Sun,
  Moon,
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Utensils,
  Home,
  Train,
  BookOpen,
  PartyPopper,
  Tv,
  BadgeIndianRupee,
  Search,
  Download,
  Edit3,
  Trash2,
  X,
  Calendar,
  Sparkles,
  Target,
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  RotateCcw,
  ShieldCheck,
  Clock,
  Filter,
  ArrowRight,
  ArrowLeft,
  UserCheck,
  Sparkle
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine
} from 'recharts';

// ============================================================================
// 1. CONSTANTS & CATEGORY CONFIGURATION
// ============================================================================

const STORAGE_KEYS = {
  SETTINGS: 'uniwallet_settings_v1',
  TRANSACTIONS: 'uniwallet_transactions_v1',
  SPLITS: 'uniwallet_splits_v1',
  GOALS: 'uniwallet_goals_v1',
  THEME: 'uniwallet_theme_v1',
  ONBOARDED: 'uniwallet_onboarded_v1'
};

const CATEGORIES = {
  'Food & Mess': {
    label: 'Food & Mess',
    bucket: 'Essentials',
    type: 'expense',
    color: '#10b981', // Emerald
    bgLight: 'bg-emerald-100 text-emerald-700',
    bgDark: 'dark:bg-emerald-950/60 dark:text-emerald-400',
    icon: Utensils
  },
  'Rent/Hostel': {
    label: 'Rent/Hostel',
    bucket: 'Essentials',
    type: 'expense',
    color: '#0ea5e9', // Sky
    bgLight: 'bg-sky-100 text-sky-700',
    bgDark: 'dark:bg-sky-950/60 dark:text-sky-400',
    icon: Home
  },
  'Travel': {
    label: 'Travel',
    bucket: 'Essentials',
    type: 'expense',
    color: '#6366f1', // Indigo
    bgLight: 'bg-indigo-100 text-indigo-700',
    bgDark: 'dark:bg-indigo-950/60 dark:text-indigo-400',
    icon: Train
  },
  'Books & Study': {
    label: 'Books & Study',
    bucket: 'Essentials',
    type: 'expense',
    color: '#8b5cf6', // Violet
    bgLight: 'bg-violet-100 text-violet-700',
    bgDark: 'dark:bg-violet-950/60 dark:text-violet-400',
    icon: BookOpen
  },
  'Hangouts': {
    label: 'Hangouts',
    bucket: 'Lifestyle',
    type: 'expense',
    color: '#f59e0b', // Amber
    bgLight: 'bg-amber-100 text-amber-700',
    bgDark: 'dark:bg-amber-950/60 dark:text-amber-400',
    icon: PartyPopper
  },
  'Subscriptions': {
    label: 'Subscriptions',
    bucket: 'Lifestyle',
    type: 'expense',
    color: '#ec4899', // Pink
    bgLight: 'bg-pink-100 text-pink-700',
    bgDark: 'dark:bg-pink-950/60 dark:text-pink-400',
    icon: Tv
  },
  'Income': {
    label: 'Income',
    bucket: 'Income',
    type: 'income',
    color: '#14b8a6', // Teal
    bgLight: 'bg-teal-100 text-teal-700',
    bgDark: 'dark:bg-teal-950/60 dark:text-teal-400',
    icon: BadgeIndianRupee
  }
};

const QUICK_MERCHANT_SUGGESTIONS = [
  { label: 'Campus Canteen', category: 'Food & Mess', amount: 85 },
  { label: 'Chai & Snacks', category: 'Food & Mess', amount: 40 },
  { label: 'Auto / Metro', category: 'Travel', amount: 60 },
  { label: 'Printouts & Lab File', category: 'Books & Study', amount: 120 },
  { label: 'Cold Coffee Hangout', category: 'Hangouts', amount: 180 },
  { label: 'Freelance / Stipend', category: 'Income', amount: 1500 }
];

// ============================================================================
// 2. HELPER & FINANCIAL CALCULATION UTILITIES (calculations.js)
// ============================================================================

const getRelativeDateStr = (daysOffset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split('T')[0];
};

const formatCurrency = (amount, symbol = '₹') => {
  const num = Number(amount) || 0;
  const isNegative = num < 0;
  const formatted = Math.abs(num).toLocaleString('en-IN', {
    maximumFractionDigits: 0
  });
  return `${isNegative ? '-' : ''}${symbol}${formatted}`;
};

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return '';
  const today = getRelativeDateStr(0);
  const yesterday = getRelativeDateStr(-1);
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const calculateDaysRemaining = (cycleEndDate) => {
  if (!cycleEndDate) return 18;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const end = new Date(cycleEndDate + 'T00:00:00');
  const diffTime = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
};

const computeBudgetMetrics = (settings, transactions, goals) => {
  const totalAllowance = Number(settings.totalAllowance) || 0;
  const fixedBills = Number(settings.fixedBills) || 0;
  const daysRemaining = calculateDaysRemaining(settings.cycleEndDate);

  // Sum extra income and expenses from logged transactions
  let extraIncome = 0;
  let totalVariableExpenses = 0;
  let essentialsVariableSpent = 0;
  let lifestyleSpent = 0;

  transactions.forEach((tx) => {
    const amt = Number(tx.amount) || 0;
    const catMeta = CATEGORIES[tx.category];
    if (tx.category === 'Income' || catMeta?.type === 'income') {
      extraIncome += amt;
    } else {
      totalVariableExpenses += amt;
      if (catMeta?.bucket === 'Essentials') {
        essentialsVariableSpent += amt;
      } else if (catMeta?.bucket === 'Lifestyle') {
        lifestyleSpent += amt;
      }
    }
  });

  // Total available pool & Safe-to-Spend daily limit
  const totalAvailable = totalAllowance + extraIncome;
  const remainingBalance = totalAvailable - fixedBills - totalVariableExpenses;
  const safeToSpendPerDay = Math.max(0, remainingBalance / Math.max(1, daysRemaining));

  // Student 60/25/15 Rule targets (based on total available funds)
  const essentialsLimit = totalAvailable * 0.60;
  const lifestyleLimit = totalAvailable * 0.25;
  const savingsTarget = totalAvailable * 0.15;

  // Fixed monthly bills (Rent/Mess base) count toward Essentials
  const essentialsSpent = fixedBills + essentialsVariableSpent;
  // Total saved across student goals
  const totalSavedInGoals = goals.reduce((acc, g) => acc + (Number(g.currentAmount) || 0), 0);

  const essentialsPct = essentialsLimit > 0 ? Math.round((essentialsSpent / essentialsLimit) * 100) : 0;
  const lifestylePct = lifestyleLimit > 0 ? Math.round((lifestyleSpent / lifestyleLimit) * 100) : 0;
  const savingsPct = savingsTarget > 0 ? Math.round((totalSavedInGoals / savingsTarget) * 100) : 0;

  // Overall health status
  const budgetUsedPct =
    totalAvailable > 0 ? Math.round(((fixedBills + totalVariableExpenses) / totalAvailable) * 100) : 0;

  let status = 'on-track';
  let statusLabel = 'On Track';
  if (remainingBalance < 0 || budgetUsedPct > 100) {
    status = 'overspent';
    statusLabel = 'Over Budget';
  } else if (budgetUsedPct >= 75 || safeToSpendPerDay < 150) {
    status = 'warning';
    statusLabel = 'Watch Spending';
  }

  return {
    totalAllowance,
    extraIncome,
    totalAvailable,
    fixedBills,
    totalVariableExpenses,
    remainingBalance,
    daysRemaining,
    safeToSpendPerDay,
    essentialsLimit,
    essentialsSpent,
    essentialsPct,
    lifestyleLimit,
    lifestyleSpent,
    lifestylePct,
    savingsTarget,
    totalSavedInGoals,
    savingsPct,
    budgetUsedPct,
    status,
    statusLabel
  };
};

// ============================================================================
// 3. REALISTIC PRE-LOADED DEMO DATA
// ============================================================================

const createDemoData = () => {
  const settings = {
    studentName: 'Aarav Sharma',
    totalAllowance: 18000,
    fixedBills: 6500, // Hostel Rent & Base Mess Fee
    cycleEndDate: getRelativeDateStr(18),
    currency: '₹'
  };

  const transactions = [
    {
      id: 'tx-1',
      amount: 145,
      category: 'Food & Mess',
      date: getRelativeDateStr(0),
      note: 'Campus Canteen Lunch & Cold Coffee'
    },
    {
      id: 'tx-2',
      amount: 60,
      category: 'Travel',
      date: getRelativeDateStr(0),
      note: 'Auto to Main Gate & Metro'
    },
    {
      id: 'tx-3',
      amount: 420,
      category: 'Hangouts',
      date: getRelativeDateStr(-1),
      note: 'Friday Pizza & Fries with Hostel Gang'
    },
    {
      id: 'tx-4',
      amount: 95,
      category: 'Food & Mess',
      date: getRelativeDateStr(-1),
      note: 'Late Night Maggi & Masala Chai'
    },
    {
      id: 'tx-5',
      amount: 680,
      category: 'Books & Study',
      date: getRelativeDateStr(-2),
      note: 'Data Structures & Algorithms Lab Manual + Printouts'
    },
    {
      id: 'tx-6',
      amount: 2500,
      category: 'Income',
      date: getRelativeDateStr(-3),
      note: 'Freelance UI Poster Design Gig'
    },
    {
      id: 'tx-7',
      amount: 59,
      category: 'Subscriptions',
      date: getRelativeDateStr(-3),
      note: 'Spotify Premium Student Plan'
    },
    {
      id: 'tx-8',
      amount: 250,
      category: 'Travel',
      date: getRelativeDateStr(-4),
      note: 'Metro Smart Card Monthly Top-up'
    },
    {
      id: 'tx-9',
      amount: 180,
      category: 'Food & Mess',
      date: getRelativeDateStr(-4),
      note: 'Fruit Bowl & Juice Corner'
    },
    {
      id: 'tx-10',
      amount: 550,
      category: 'Hangouts',
      date: getRelativeDateStr(-5),
      note: 'Weekend Movie Ticket (Student Offer)'
    },
    {
      id: 'tx-11',
      amount: 149,
      category: 'Subscriptions',
      date: getRelativeDateStr(-6),
      note: 'YouTube Premium Student'
    },
    {
      id: 'tx-12',
      amount: 340,
      category: 'Books & Study',
      date: getRelativeDateStr(-7),
      note: 'Scientific Calculator Battery & Notebooks'
    },
    {
      id: 'tx-13',
      amount: 210,
      category: 'Food & Mess',
      date: getRelativeDateStr(-8),
      note: 'South Indian Thali at Gate 2'
    },
    {
      id: 'tx-14',
      amount: 320,
      category: 'Hangouts',
      date: getRelativeDateStr(-9),
      note: 'Badminton Court Booking Split'
    },
    {
      id: 'tx-15',
      amount: 90,
      category: 'Travel',
      date: getRelativeDateStr(-10),
      note: 'E-Rickshaw & Bus Pass'
    },
    {
      id: 'tx-16',
      amount: 450,
      category: 'Rent/Hostel',
      date: getRelativeDateStr(-11),
      note: 'Hostel Laundry & Room Cleaning Supplies'
    }
  ];

  const splits = [
    {
      id: 'sp-1',
      person: 'Rohan Verma',
      description: 'Hostel Room Wi-Fi & Extension Board',
      totalBill: 900,
      splitAmount: 450,
      direction: 'owed_to_me', // Owed to You
      date: getRelativeDateStr(-2)
    },
    {
      id: 'sp-2',
      person: 'Ananya Nair',
      description: 'Late Night Zepto Snacks & Coffee',
      totalBill: 640,
      splitAmount: 320,
      direction: 'i_owe', // You Owe
      date: getRelativeDateStr(-1)
    },
    {
      id: 'sp-3',
      person: 'Kabir Singh',
      description: 'Shared Uber to Railway Station',
      totalBill: 560,
      splitAmount: 280,
      direction: 'owed_to_me',
      date: getRelativeDateStr(-4)
    }
  ];

  const goals = [
    {
      id: 'gl-1',
      title: 'MacBook / Coding Laptop',
      targetAmount: 15000,
      currentAmount: 4500,
      deadline: 'May 2027',
      color: '#10b981'
    },
    {
      id: 'gl-2',
      title: 'End-Sem Manali Trip',
      targetAmount: 6000,
      currentAmount: 2200,
      deadline: 'Mar 2027',
      color: '#0ea5e9'
    },
    {
      id: 'gl-3',
      title: 'Student Emergency Fund',
      targetAmount: 5000,
      currentAmount: 1800,
      deadline: 'Ongoing',
      color: '#8b5cf6'
    }
  ];

  return { settings, transactions, splits, goals };
};

// ============================================================================
// 4. BUDGET CONTEXT & STATE MANAGEMENT (BudgetContext.jsx)
// ============================================================================

const BudgetContext = createContext(null);

const useBudget = () => {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error('useBudget must be used within BudgetProvider');
  return ctx;
};

const BudgetProvider = ({ children }) => {
  const demo = useMemo(() => createDemoData(), []);

  const [isOnboarded, setIsOnboarded] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.ONBOARDED) === 'true';
    } catch {
      return false;
    }
  });

  const [darkMode, setDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.THEME);
      if (saved !== null) return saved === 'dark';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return saved ? JSON.parse(saved) : demo.settings;
    } catch {
      return demo.settings;
    }
  });

  const [transactions, setTransactions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      return saved ? JSON.parse(saved) : demo.transactions;
    } catch {
      return demo.transactions;
    }
  });

  const [splits, setSplits] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SPLITS);
      return saved ? JSON.parse(saved) : demo.splits;
    } catch {
      return demo.splits;
    }
  });

  const [goals, setGoals] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.GOALS);
      return saved ? JSON.parse(saved) : demo.goals;
    } catch {
      return demo.goals;
    }
  });

  // Sync theme to DOM & localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ONBOARDED, isOnboarded ? 'true' : 'false');
    } catch {}
  }, [isOnboarded]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, darkMode ? 'dark' : 'light');
      if (darkMode) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
    } catch {}
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SPLITS, JSON.stringify(splits));
    } catch {}
  }, [splits]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(goals));
    } catch {}
  }, [goals]);

  // CRUD Actions
  const addTransaction = (txData) => {
    const newTx = {
      ...txData,
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      amount: Number(txData.amount)
    };
    setTransactions((prev) => [newTx, ...prev]);
  };

  const updateTransaction = (id, updatedData) => {
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.id === id ? { ...tx, ...updatedData, amount: Number(updatedData.amount) } : tx
      )
    );
  };

  const deleteTransaction = (id) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const addSplit = (splitData) => {
    const newSplit = {
      ...splitData,
      id: `sp-${Date.now()}`,
      totalBill: Number(splitData.totalBill),
      splitAmount: Number(splitData.splitAmount),
      date: splitData.date || getRelativeDateStr(0)
    };
    setSplits((prev) => [newSplit, ...prev]);
  };

  const settleSplit = (id) => {
    setSplits((prev) => prev.filter((sp) => sp.id !== id));
  };

  const addGoal = (goalData) => {
    const colors = ['#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#ec4899'];
    const newGoal = {
      id: `gl-${Date.now()}`,
      title: goalData.title,
      targetAmount: Number(goalData.targetAmount),
      currentAmount: Number(goalData.currentAmount) || 0,
      deadline: goalData.deadline || 'Semester End',
      color: colors[goals.length % colors.length]
    };
    setGoals((prev) => [...prev, newGoal]);
  };

  const addFundsToGoal = (id, amountToAdd) => {
    const addVal = Number(amountToAdd) || 0;
    if (addVal <= 0) return;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, currentAmount: Math.min(g.targetAmount * 1.5, g.currentAmount + addVal) }
          : g
      )
    );
  };

  const deleteGoal = (id) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const resetToDemoData = () => {
    const fresh = createDemoData();
    setSettings((prev) => ({
      ...fresh.settings,
      studentName: prev.studentName && prev.studentName !== 'Aarav Sharma' ? prev.studentName : fresh.settings.studentName
    }));
    setTransactions(fresh.transactions);
    setSplits(fresh.splits);
    setGoals(fresh.goals);
    setIsOnboarded(true);
  };

  const completeOnboarding = ({
    studentName,
    totalAllowance,
    fixedBills,
    daysInCycle,
    currency,
    useSampleData
  }) => {
    const cleanName = studentName.trim();
    const allowanceVal = Math.max(0, Number(totalAllowance) || 0);
    const fixedVal = Math.max(0, Number(fixedBills) || 0);
    const daysVal = Math.max(1, Number(daysInCycle) || 30);

    const newSettings = {
      studentName: cleanName,
      totalAllowance: allowanceVal,
      fixedBills: fixedVal,
      cycleEndDate: getRelativeDateStr(daysVal),
      currency: currency || '₹'
    };

    setSettings(newSettings);

    if (useSampleData) {
      const fresh = createDemoData();
      setTransactions(fresh.transactions);
      setSplits(fresh.splits);
      setGoals(fresh.goals);
    } else {
      setTransactions([]);
      setSplits([]);
      setGoals([
        {
          id: 'gl-starter-1',
          title: 'Emergency Student Fund',
          targetAmount: Math.max(1000, Math.round(allowanceVal * 0.25)),
          currentAmount: 0,
          deadline: 'Semester End',
          color: '#10b981'
        }
      ]);
    }

    setIsOnboarded(true);
  };

  const reopenOnboarding = () => {
    setIsOnboarded(false);
  };

  const metrics = useMemo(
    () => computeBudgetMetrics(settings, transactions, goals),
    [settings, transactions, goals]
  );

  const value = {
    isOnboarded,
    completeOnboarding,
    reopenOnboarding,
    darkMode,
    setDarkMode,
    settings,
    setSettings,
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    splits,
    addSplit,
    settleSplit,
    goals,
    addGoal,
    addFundsToGoal,
    deleteGoal,
    resetToDemoData,
    metrics
  };

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
};

// ============================================================================
// 4.5 FIRST-TIME ONBOARDING FLOW (OnboardingScreen.jsx)
// ============================================================================

const OnboardingScreen = () => {
  const { completeOnboarding, darkMode, setDarkMode, settings } = useBudget();

  const [step, setStep] = useState(1);
  const [name, setName] = useState(
    settings.studentName && settings.studentName !== 'Aarav Sharma' ? settings.studentName : ''
  );
  const [currency, setCurrency] = useState(settings.currency || '₹');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [fixedBills, setFixedBills] = useState('');
  const [daysRemaining, setDaysRemaining] = useState('30');
  const [error, setError] = useState('');

  const nameInputRef = useRef(null);
  const budgetInputRef = useRef(null);

  useEffect(() => {
    if (step === 1) {
      setTimeout(() => nameInputRef.current?.focus(), 60);
    } else if (step === 2) {
      setTimeout(() => budgetInputRef.current?.focus(), 60);
    }
  }, [step]);

  const handleNextStep = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your name so we can personalize your budget.');
      nameInputRef.current?.focus();
      return;
    }
    setError('');
    setStep(2);
  };

  const handleFinish = (useSampleData = false) => {
    const budgetVal = parseFloat(monthlyBudget);
    if (isNaN(budgetVal) || budgetVal <= 0) {
      setError('Please enter a valid monthly budget greater than 0.');
      budgetInputRef.current?.focus();
      return;
    }
    const fixedVal = parseFloat(fixedBills) || 0;
    const daysVal = Math.max(1, parseInt(daysRemaining, 10) || 30);

    setError('');
    completeOnboarding({
      studentName: name.trim(),
      totalAllowance: budgetVal,
      fixedBills: fixedVal,
      daysInCycle: daysVal,
      currency,
      useSampleData
    });
  };

  const previewDailyLimit = useMemo(() => {
    const b = parseFloat(monthlyBudget) || 0;
    const f = parseFloat(fixedBills) || 0;
    const d = Math.max(1, parseInt(daysRemaining, 10) || 30);
    return Math.max(0, (b - f) / d);
  }, [monthlyBudget, fixedBills, daysRemaining]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-4 sm:p-6 transition-colors">
      {/* Top Bar */}
      <div className="max-w-xl w-full mx-auto flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">
              UniWallet
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Smart Student Setup
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Toggle theme"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Onboarding Card */}
      <div className="max-w-xl w-full mx-auto my-auto py-6">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
          {/* Progress Header */}
          <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              <span>Step {step} of 2</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {step === 1 ? 'Personalize Profile' : 'Set Monthly Allowance'}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-300"
                style={{ width: step === 1 ? '50%' : '100%' }}
              />
            </div>
          </div>

          {/* Step 1: Enter Name */}
          {step === 1 && (
            <form onSubmit={handleNextStep} className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                  <Sparkle className="w-3.5 h-3.5" />
                  First-Time Setup
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Welcome to UniWallet! What should we call you?
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  We will personalize your daily Safe-to-Spend tracker, insights, and student budget
                  dashboard with your name.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Your First Name or Nickname
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  placeholder="e.g., Rohan, Priya, Alex..."
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full px-4 py-3.5 text-lg font-semibold rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                />
                {error && (
                  <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Step 2: Enter Monthly Budget */}
          {step === 2 && (
            <div className="p-6 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Name
                </button>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Hi {name.trim()}! What is your monthly budget?
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Enter your monthly pocket money, stipend, or allowance to calculate your daily
                  Safe-to-Spend limit.
                </p>
              </div>

              {/* Currency Selector + Monthly Budget Input */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Monthly Allowance / Budget
                  </label>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    {['₹', '$', '€'].map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => setCurrency(sym)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                          currency === sym
                            ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-400">
                    {currency}
                  </span>
                  <input
                    ref={budgetInputRef}
                    type="number"
                    min="1"
                    step="any"
                    placeholder="15000"
                    value={monthlyBudget}
                    onChange={(e) => {
                      setMonthlyBudget(e.target.value);
                      if (error) setError('');
                    }}
                    className="w-full pl-11 pr-4 py-3.5 text-2xl sm:text-3xl font-extrabold rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all"
                  />
                </div>
              </div>

              {/* Optional Fixed Bills & Days Remaining */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Fixed Bills (Optional, {currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 (Rent, Mess, Wi-Fi)"
                    value={fixedBills}
                    onChange={(e) => setFixedBills(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Days Left in Cycle
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={daysRemaining}
                    onChange={(e) => setDaysRemaining(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Instant Live Preview Pill */}
              {parseFloat(monthlyBudget) > 0 && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    {name.trim()}&apos;s Starting Safe-to-Spend:
                  </span>
                  <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(previewDailyLimit, currency)} / day
                  </span>
                </div>
              )}

              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {error}
                </p>
              )}

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleFinish(false)}
                  className="w-full py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Start My Budget</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinish(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold transition-colors"
                >
                  Start with Sample Demo Data (keeps {name.trim()}&apos;s name & budget)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Note */}
      <p className="text-center text-xs text-slate-400 pb-2">
        Saved locally in your browser • Private & instant student finance tracking
      </p>
    </div>
  );
};

// ============================================================================
// 5. NAVIGATION COMPONENTS (Sidebar & MobileNav)
// ============================================================================

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: Receipt },
  { id: 'analytics', label: 'Analytics', icon: PieChartIcon },
  { id: 'splits-goals', label: 'Split & Goals', icon: Users },
  { id: 'setup', label: 'Budget Setup', icon: Settings }
];

const Sidebar = ({ activeTab, setActiveTab }) => {
  const { darkMode, setDarkMode, settings, metrics } = useBudget();

  return (
    <aside className="hidden md:flex md:flex-col md:w-64 md:fixed md:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 z-30 transition-colors">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-6 h-16 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-white">
              UniWallet
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Student Budget AI
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
              {item.id === 'dashboard' && (
                <span
                  className={`ml-auto text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                    metrics.status === 'on-track'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                      : metrics.status === 'warning'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                  }`}
                >
                  {formatCurrency(metrics.safeToSpendPerDay, settings.currency)}/d
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Theme & Student Card */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
        {/* Student Identity Badge */}
        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50">
          <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 uppercase">
            {(settings.studentName || 'S').slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {settings.studentName || 'Student'}
            </p>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
              Budget: {formatCurrency(settings.totalAllowance, settings.currency)}
            </p>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Cycle Remaining</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {metrics.daysRemaining} days
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(8, (metrics.daysRemaining / 30) * 100))}%` }}
            />
          </div>
        </div>

        <button
          onClick={() => setDarkMode(!darkMode)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          <span className="flex items-center gap-2.5">
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
            {darkMode ? 'Light Mode' : 'Dark Mode'}
          </span>
          <span className="text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
            {darkMode ? 'Dark' : 'Light'}
          </span>
        </button>
      </div>
    </aside>
  );
};

const MobileNav = ({ activeTab, setActiveTab }) => {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 z-30 px-1 py-1.5">
      <div className="grid grid-cols-5 gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-colors ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-medium truncate max-w-full">
                {item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

// ============================================================================
// 6. QUICK-ADD / EDIT TRANSACTION MODAL (QuickAddModal.jsx)
// ============================================================================

const QuickAddModal = ({ isOpen, onClose, editingTx = null }) => {
  const { settings, addTransaction, updateTransaction } = useBudget();
  const amountInputRef = useRef(null);

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food & Mess');
  const [date, setDate] = useState(getRelativeDateStr(0));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editingTx) {
        setAmount(String(editingTx.amount));
        setCategory(editingTx.category);
        setDate(editingTx.date);
        setNote(editingTx.note || '');
      } else {
        setAmount('');
        setCategory('Food & Mess');
        setDate(getRelativeDateStr(0));
        setNote('');
      }
      setError('');
      setTimeout(() => {
        amountInputRef.current?.focus();
      }, 60);
    }
  }, [isOpen, editingTx]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive amount greater than 0.');
      amountInputRef.current?.focus();
      return;
    }
    if (!date) {
      setError('Please select a valid date.');
      return;
    }

    const payload = {
      amount: numericAmount,
      category,
      date,
      note: note.trim() || category
    };

    if (editingTx) {
      updateTransaction(editingTx.id, payload);
    } else {
      addTransaction(payload);
    }
    onClose();
  };

  const applyQuickSuggestion = (sug) => {
    setNote(sug.label);
    setCategory(sug.category);
    if (!amount) setAmount(String(sug.amount));
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {editingTx ? 'Edit Transaction' : 'Quick Log Entry'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Updates your Safe-to-Spend & 60/25/15 tracker instantly
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[85vh] overflow-y-auto">
          {/* Step 1: Amount */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              1. Amount ({settings.currency})
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-400">
                {settings.currency}
              </span>
              <input
                ref={amountInputRef}
                type="number"
                step="any"
                min="0.01"
                placeholder="0"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                className="w-full pl-11 pr-4 py-3.5 text-3xl font-extrabold rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all"
              />
            </div>
            {error && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {error}
              </p>
            )}
          </div>

          {/* Step 2: Category Icon Grid */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                2. Category
              </label>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                Bucket: {CATEGORIES[category]?.bucket}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {Object.values(CATEGORIES).map((cat) => {
                const Icon = cat.icon;
                const selected = category === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => setCategory(cat.label)}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-center transition-all ${
                      selected
                        ? 'border-emerald-500 bg-emerald-50/90 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1" style={{ color: selected ? cat.color : undefined }} />
                    <span className="text-[11px] font-medium leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Date & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                3. Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Note / Merchant
              </label>
              <input
                type="text"
                placeholder="e.g., Campus Canteen..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* One-Tap Student Presets */}
          {!editingTx && (
            <div>
              <span className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Quick-tap student presets:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_MERCHANT_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug.label}
                    type="button"
                    onClick={() => applyQuickSuggestion(sug)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-100 hover:text-emerald-800 dark:hover:bg-emerald-950 dark:hover:text-emerald-300 transition-colors"
                  >
                    + {sug.label} ({settings.currency}
                    {sug.amount})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-2 py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-md shadow-emerald-600/20 transition-all"
            >
              {editingTx ? 'Save Changes' : 'Save Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// 7. PAGE 1: DASHBOARD (DashboardPage.jsx)
// ============================================================================

const DashboardPage = ({ onNavigate, onOpenQuickAdd, onEditTx }) => {
  const { settings, transactions, deleteTransaction, metrics } = useBudget();
  const cur = settings.currency;

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0))
      .slice(0, 5);
  }, [transactions]);

  const getBarColorClass = (pct, isSavings = false) => {
    if (isSavings) {
      return pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-sky-500' : 'bg-amber-500';
    }
    if (pct > 100) return 'bg-rose-500';
    if (pct >= 75) return 'bg-amber-500';
    return 'bg-emerald-500';
  };

  const getStatusBadgeStyle = (status) => {
    if (status === 'overspent') {
      return 'bg-rose-500/20 text-rose-100 border-rose-400/40';
    }
    if (status === 'warning') {
      return 'bg-amber-500/20 text-amber-100 border-amber-400/40';
    }
    return 'bg-emerald-400/20 text-emerald-50 border-emerald-300/40';
  };

  const allocationBuckets = [
    {
      title: 'Essentials (60%)',
      subtitle: 'Hostel/Rent, Mess, Travel & Books',
      spent: metrics.essentialsSpent,
      limit: metrics.essentialsLimit,
      pct: metrics.essentialsPct,
      isSavings: false
    },
    {
      title: 'Lifestyle (25%)',
      subtitle: 'Hangouts, Cafes & Subscriptions',
      spent: metrics.lifestyleSpent,
      limit: metrics.lifestyleLimit,
      pct: metrics.lifestylePct,
      isSavings: false
    },
    {
      title: 'Savings & Goals (15%)',
      subtitle: 'Active Student Goal Reserves',
      spent: metrics.totalSavedInGoals,
      limit: metrics.savingsTarget,
      pct: metrics.savingsPct,
      isSavings: true
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Greeting Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Welcome back, {settings.studentName || 'Student'}! 👋
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Here is {settings.studentName || 'your'}&apos;s daily spending pulse &amp; 60/25/15
            student budget breakdown.
          </p>
        </div>
        <button
          onClick={onOpenQuickAdd}
          className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          Log Expense
        </button>
      </div>

      {/* Hero Safe-to-Spend Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white p-6 sm:p-8 shadow-xl border border-slate-800">
        <div className="absolute -right-12 -top-12 w-52 h-52 rounded-full bg-emerald-500/15 blur-2xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-44 h-44 rounded-full bg-teal-500/10 blur-2xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                {settings.studentName || 'Student'}&apos;s Daily Safe Limit
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeStyle(
                  metrics.status
                )}`}
              >
                {metrics.status === 'on-track' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {metrics.statusLabel}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
                {formatCurrency(metrics.safeToSpendPerDay, cur)}
              </span>
              <span className="text-sm text-slate-300 font-medium">/ day</span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 max-w-md">
              Calculated after reserving{' '}
              <span className="font-semibold text-white">
                {formatCurrency(metrics.fixedBills, cur)}
              </span>{' '}
              for fixed hostel/mess bills across{' '}
              <span className="font-semibold text-emerald-300">
                {metrics.daysRemaining} days left
              </span>
              .
            </p>
          </div>

          {/* 3 Mini Metric Cards inside Hero */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:min-w-[360px]">
            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10">
              <span className="block text-[11px] text-slate-300">Remaining Pool</span>
              <span
                className={`block text-base sm:text-lg font-bold mt-0.5 ${
                  metrics.remainingBalance < 0 ? 'text-rose-300' : 'text-white'
                }`}
              >
                {formatCurrency(metrics.remainingBalance, cur)}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10">
              <span className="block text-[11px] text-slate-300">Total Pool</span>
              <span className="block text-base sm:text-lg font-bold text-emerald-300 mt-0.5">
                {formatCurrency(metrics.totalAvailable, cur)}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/10">
              <span className="block text-[11px] text-slate-300">Cycle Left</span>
              <span className="block text-base sm:text-lg font-bold text-white mt-0.5">
                {metrics.daysRemaining}d
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Student 60 / 25 / 15 Rule Allocation Bars */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Student 60 / 25 / 15 Rule
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Smart guardrail limits based on {formatCurrency(metrics.totalAvailable, cur)} total
              funds
            </p>
          </div>
          <button
            onClick={() => onNavigate('analytics')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
          >
            Deep Insights <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {allocationBuckets.map((b) => {
            const barColor = getBarColorClass(b.pct, b.isSavings);
            const isOver = !b.isSavings && b.pct > 100;
            const isWarn = !b.isSavings && b.pct >= 75 && b.pct <= 100;

            return (
              <div
                key={b.title}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {b.title}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        isOver
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : isWarn
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {b.pct}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{b.subtitle}</p>
                </div>

                <div>
                  <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-2">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(4, b.pct))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {formatCurrency(b.spent, cur)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      of {formatCurrency(b.limit, cur)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Recent Activity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Your latest 5 pocket money entries
            </p>
          </div>
          <button
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            View All ({transactions.length})
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="text-center py-8 text-sm text-slate-500 dark:text-slate-400">
            No transactions yet. Tap <span className="font-semibold">+</span> to log your first
            expense!
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentTransactions.map((tx) => {
              const cat = CATEGORIES[tx.category] || CATEGORIES['Food & Mess'];
              const Icon = cat.icon;
              const isIncome = cat.type === 'income';

              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cat.bgLight} ${cat.bgDark}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {tx.note || tx.category}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{tx.category}</span>
                        <span>•</span>
                        <span>{formatDisplayDate(tx.date)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm sm:text-base font-bold ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, cur)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onEditTx(tx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteTransaction(tx.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 8. PAGE 2: TRANSACTIONS & CSV EXPORT (TransactionsPage.jsx)
// ============================================================================

const TransactionsPage = ({ onEditTx }) => {
  const { settings, transactions, deleteTransaction } = useBudget();
  const cur = settings.currency;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedType, setSelectedType] = useState('All'); // All | Expense | Income
  const [dateFilter, setDateFilter] = useState('all'); // all | 7d | month

  const filteredTransactions = useMemo(() => {
    const sevenDaysAgo = getRelativeDateStr(-7);
    const currentMonthPrefix = getRelativeDateStr(0).slice(0, 7);

    return transactions
      .filter((tx) => {
        const catMeta = CATEGORIES[tx.category];
        const isIncome = catMeta?.type === 'income';

        if (selectedType === 'Income' && !isIncome) return false;
        if (selectedType === 'Expense' && isIncome) return false;

        if (selectedCategory !== 'All' && tx.category !== selectedCategory) return false;

        if (dateFilter === '7d' && tx.date < sevenDaysAgo) return false;
        if (dateFilter === 'month' && !tx.date.startsWith(currentMonthPrefix)) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchNote = (tx.note || '').toLowerCase().includes(q);
          const matchCat = (tx.category || '').toLowerCase().includes(q);
          if (!matchNote && !matchCat) return false;
        }

        return true;
      })
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  }, [transactions, searchQuery, selectedCategory, selectedType, dateFilter]);

  const handleExportCSV = () => {
    if (filteredTransactions.length === 0) return;

    const headers = ['Date', 'Category', 'Bucket', 'Type', 'Note', `Amount (${cur})`];
    const rows = filteredTransactions.map((tx) => {
      const catMeta = CATEGORIES[tx.category] || { bucket: 'Essentials', type: 'expense' };
      const safeNote = `"${(tx.note || '').replace(/"/g, '""')}"`;
      return [
        tx.date,
        tx.category,
        catMeta.bucket,
        catMeta.type.toUpperCase(),
        safeNote,
        tx.amount
      ].join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `uniwallet_transactions_${getRelativeDateStr(0)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export CSV */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Transactions</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, and export your student expense history
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          disabled={filteredTransactions.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 disabled:opacity-40 text-white text-sm font-semibold transition-all shadow-xs"
        >
          <Download className="w-4 h-4" />
          Export CSV ({filteredTransactions.length})
        </button>
      </div>

      {/* Filters Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Search Input */}
          <div className="relative md:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search canteen, metro, book..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Type Filter Pills */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {['All', 'Expense', 'Income'].map((type) => (
              <button
                key={type}
                onClick={() => setSelectedType(type)}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  selectedType === type
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          {/* Date Range Filter */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {[
              { id: 'all', label: 'All Time' },
              { id: '7d', label: 'Last 7 Days' },
              { id: 'month', label: 'This Month' }
            ].map((df) => (
              <button
                key={df.id}
                onClick={() => setDateFilter(df.id)}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                  dateFilter === df.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {df.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          {['All', ...Object.keys(CATEGORIES)].map((catName) => (
            <button
              key={catName}
              onClick={() => setSelectedCategory(catName)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                selectedCategory === catName
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {catName}
            </button>
          ))}
        </div>
      </div>

      {/* Results: Desktop Table + Mobile Cards */}
      {filteredTransactions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-200">
            No matching transactions found
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try clearing your search query or switching category filters.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Note / Merchant</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">60/25/15 Bucket</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredTransactions.map((tx) => {
                  const cat = CATEGORIES[tx.category] || CATEGORIES['Food & Mess'];
                  const Icon = cat.icon;
                  const isIncome = cat.type === 'income';

                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.bgLight} ${cat.bgDark}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {tx.note || tx.category}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                          {cat.bucket}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold ${
                          isIncome
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(tx.amount, cur)}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEditTx(tx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Edit"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => deleteTransaction(tx.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredTransactions.map((tx) => {
              const cat = CATEGORIES[tx.category] || CATEGORIES['Food & Mess'];
              const Icon = cat.icon;
              const isIncome = cat.type === 'income';

              return (
                <div
                  key={tx.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cat.bgLight} ${cat.bgDark}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {tx.note || tx.category}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tx.category} • {formatDisplayDate(tx.date)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        isIncome
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(tx.amount, cur)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onEditTx(tx)}
                        className="p-1 text-slate-400 hover:text-sky-500"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteTransaction(tx.id)}
                        className="p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// 9. PAGE 3: ANALYTICS & SMART INSIGHTS (AnalyticsPage.jsx)
// ============================================================================

const AnalyticsPage = () => {
  const { settings, transactions, metrics, darkMode } = useBudget();
  const cur = settings.currency;

  // Category Breakdown Data (Expenses only)
  const categoryChartData = useMemo(() => {
    const totals = {};
    transactions.forEach((tx) => {
      const catMeta = CATEGORIES[tx.category];
      if (!catMeta || catMeta.type === 'income') return;
      totals[tx.category] = (totals[tx.category] || 0) + Number(tx.amount);
    });

    return Object.entries(totals)
      .map(([name, value]) => ({
        name,
        value,
        color: CATEGORIES[name]?.color || '#10b981'
      }))
      .sort((a, b) => b.value - a.value);
  }, [transactions]);

  // Last 7 Days Daily Spending vs Safe Limit
  const last7DaysData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = getRelativeDateStr(-i);
      const daySpent = transactions
        .filter((tx) => tx.date === dateStr && CATEGORIES[tx.category]?.type !== 'income')
        .reduce((sum, tx) => sum + Number(tx.amount), 0);

      const d = new Date(dateStr + 'T00:00:00');
      days.push({
        date: dateStr,
        label: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }),
        spent: daySpent,
        safeLimit: Math.round(metrics.safeToSpendPerDay)
      });
    }
    return days;
  }, [transactions, metrics.safeToSpendPerDay]);

  // Dynamic Smart Insights
  const smartInsights = useMemo(() => {
    const alerts = [];
    const userName = settings.studentName || 'Student';

    if (metrics.lifestylePct > 100) {
      alerts.push({
        type: 'danger',
        title: `Heads up ${userName}: Lifestyle Cap Exceeded`,
        text: `Your Hangouts & Subscriptions used ${metrics.lifestylePct}% of your 25% lifestyle allowance. Pause non-essential outings for a few days.`
      });
    } else if (metrics.lifestylePct >= 75) {
      alerts.push({
        type: 'warning',
        title: `Watch out ${userName}: Lifestyle Nearing Limit`,
        text: `You have used ${metrics.lifestylePct}% of your Lifestyle budget (${formatCurrency(
          metrics.lifestyleSpent,
          cur
        )} / ${formatCurrency(metrics.lifestyleLimit, cur)}).`
      });
    } else {
      alerts.push({
        type: 'success',
        title: `Great job ${userName}, your essentials & lifestyle are balanced!`,
        text: `Your Lifestyle spending is at ${metrics.lifestylePct}% of your 25% guardrail, keeping your monthly budget on track.`
      });
    }

    if (categoryChartData.length > 0) {
      const top = categoryChartData[0];
      alerts.push({
        type: 'info',
        title: `Highest Variable Category: ${top.name}`,
        text: `${userName}, you've spent ${formatCurrency(
          top.value,
          cur
        )} on ${top.name} this cycle. Meal-prepping or using student passes can trim this by ~15%.`
      });
    }

    const avg7Day =
      last7DaysData.reduce((acc, d) => acc + d.spent, 0) / Math.max(1, last7DaysData.length);
    if (avg7Day <= metrics.safeToSpendPerDay) {
      alerts.push({
        type: 'success',
        title: `Strong Daily Discipline, ${userName}`,
        text: `Your 7-day average spend (${formatCurrency(
          Math.round(avg7Day),
          cur
        )}/day) is safely below your ${formatCurrency(
          Math.round(metrics.safeToSpendPerDay),
          cur
        )} daily cap!`
      });
    }

    return alerts;
  }, [metrics, categoryChartData, last7DaysData, cur, settings.studentName]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Analytics & Smart Insights
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Visual breakdown of your spending patterns and automated student advisor alerts
        </p>
      </div>

      {/* Smart Insights Banner */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-slate-900 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 p-5">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-sm mb-3">
          <Sparkles className="w-4 h-4" />
          <span>AI Budget Coach Insights</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {smartInsights.map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800 shadow-2xs"
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    item.type === 'danger'
                      ? 'bg-rose-500'
                      : item.type === 'warning'
                      ? 'bg-amber-500'
                      : item.type === 'success'
                      ? 'bg-emerald-500'
                      : 'bg-sky-500'
                  }`}
                />
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown Donut Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Variable Spending by Category
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Excludes fixed monthly hostel/mess reserve ({formatCurrency(metrics.fixedBills, cur)})
          </p>

          {categoryChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No variable expenses logged yet.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-1/2 h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {categoryChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(val) => formatCurrency(val, cur)}
                      contentStyle={{
                        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                        borderColor: darkMode ? '#1e293b' : '#e2e8f0',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: darkMode ? '#f8fafc' : '#0f172a'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full sm:w-1/2 space-y-2.5">
                {categoryChartData.map((cat) => {
                  const pct =
                    metrics.totalVariableExpenses > 0
                      ? Math.round((cat.value / metrics.totalVariableExpenses) * 100)
                      : 0;
                  return (
                    <div key={cat.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                          {cat.name}
                        </span>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {formatCurrency(cat.value, cur)}
                        </span>
                        <span className="text-slate-400 ml-1">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Last 7 Days Spending vs Safe Limit Bar Chart */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              7-Day Spending vs. Safe Limit
            </h2>
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              Cap: {formatCurrency(metrics.safeToSpendPerDay, cur)}/d
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Dashed line indicates your current daily Safe-to-Spend threshold
          </p>

          <div className="w-full h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={last7DaysData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={darkMode ? '#1e293b' : '#e2e8f0'}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: darkMode ? '#94a3b8' : '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  formatter={(val) => formatCurrency(val, cur)}
                  cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  contentStyle={{
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                    borderColor: darkMode ? '#1e293b' : '#e2e8f0',
                    borderRadius: '12px',
                    fontSize: '12px'
                  }}
                />
                <ReferenceLine
                  y={Math.round(metrics.safeToSpendPerDay)}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Bar dataKey="spent" name="Daily Spent" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {last7DaysData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.spent > entry.safeLimit ? '#f43f5e' : '#10b981'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 10. PAGE 4: ROOMMATE SPLIT & SAVINGS GOALS (SplitAndGoalsPage.jsx)
// ============================================================================

const SplitAndGoalsPage = () => {
  const {
    settings,
    splits,
    addSplit,
    settleSplit,
    goals,
    addGoal,
    addFundsToGoal,
    deleteGoal
  } = useBudget();
  const cur = settings.currency;

  // Split Form State
  const [person, setPerson] = useState('');
  const [description, setDescription] = useState('');
  const [totalBill, setTotalBill] = useState('');
  const [splitAmount, setSplitAmount] = useState('');
  const [direction, setDirection] = useState('owed_to_me');
  const [splitError, setSplitError] = useState('');

  // New Goal Form State
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');

  const owedToYouTotal = useMemo(
    () =>
      splits
        .filter((s) => s.direction === 'owed_to_me')
        .reduce((sum, s) => sum + Number(s.splitAmount), 0),
    [splits]
  );

  const youOweTotal = useMemo(
    () =>
      splits
        .filter((s) => s.direction === 'i_owe')
        .reduce((sum, s) => sum + Number(s.splitAmount), 0),
    [splits]
  );

  const handleTotalBillChange = (val) => {
    setTotalBill(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setSplitAmount(String(Math.round(num / 2)));
    }
  };

  const handleAddSplit = (e) => {
    e.preventDefault();
    const splitVal = parseFloat(splitAmount);
    const totalVal = parseFloat(totalBill) || splitVal * 2;
    if (!person.trim()) {
      setSplitError("Enter your roommate's or friend's name.");
      return;
    }
    if (isNaN(splitVal) || splitVal <= 0) {
      setSplitError('Enter a valid split amount.');
      return;
    }

    addSplit({
      person: person.trim(),
      description: description.trim() || 'Shared Student Expense',
      totalBill: totalVal,
      splitAmount: splitVal,
      direction
    });

    setPerson('');
    setDescription('');
    setTotalBill('');
    setSplitAmount('');
    setSplitError('');
  };

  const handleCreateGoal = (e) => {
    e.preventDefault();
    const target = parseFloat(goalTarget);
    if (!goalTitle.trim() || isNaN(target) || target <= 0) return;

    addGoal({
      title: goalTitle.trim(),
      targetAmount: target,
      currentAmount: 0,
      deadline: goalDeadline.trim() || 'Semester End'
    });

    setGoalTitle('');
    setGoalTarget('');
    setGoalDeadline('');
    setShowGoalForm(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Roommate Splits & Savings Goals
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track shared hostel/flat bills and build your student savings targets
        </p>
      </div>

      {/* SECTION A: ROOMMATE IOU / SPLIT TRACKER */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Owed to You Summary */}
          <div className="p-5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Owed to You
              </span>
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-800 dark:text-emerald-300 mt-1">
                {formatCurrency(owedToYouTotal, cur)}
              </p>
              <span className="text-xs text-emerald-600/80 dark:text-emerald-400/80">
                From {splits.filter((s) => s.direction === 'owed_to_me').length} active splits
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowDownLeft className="w-6 h-6" />
            </div>
          </div>

          {/* You Owe Summary */}
          <div className="p-5 rounded-2xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                You Owe
              </span>
              <p className="text-2xl sm:text-3xl font-extrabold text-rose-800 dark:text-rose-300 mt-1">
                {formatCurrency(youOweTotal, cur)}
              </p>
              <span className="text-xs text-rose-600/80 dark:text-rose-400/80">
                Across {splits.filter((s) => s.direction === 'i_owe').length} pending bills
              </span>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <ArrowUpRight className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Add Split & Active Split List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add Shared Expense Form */}
          <form
            onSubmit={handleAddSplit}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Add Shared Expense
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Roommate / Friend Name
              </label>
              <input
                type="text"
                placeholder="e.g., Rohan"
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                What was it for?
              </label>
              <input
                type="text"
                placeholder="e.g., Wi-Fi Bill, Groceries..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Total Bill ({cur})
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="600"
                  value={totalBill}
                  onChange={(e) => handleTotalBillChange(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Split Share ({cur})
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="300"
                  value={splitAmount}
                  onChange={(e) => setSplitAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDirection('owed_to_me')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  direction === 'owed_to_me'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                They Owe Me
              </button>
              <button
                type="button"
                onClick={() => setDirection('i_owe')}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all ${
                  direction === 'i_owe'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                I Owe Them
              </button>
            </div>

            {splitError && <p className="text-xs text-rose-500 font-medium">{splitError}</p>}

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              Add Split Entry
            </button>
          </form>

          {/* Active Splits List */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Active Roommate IOUs ({splits.length})
            </h2>

            {splits.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                All settled up! No pending roommate splits.
              </div>
            ) : (
              <div className="space-y-3">
                {splits.map((sp) => {
                  const isOwedToMe = sp.direction === 'owed_to_me';
                  return (
                    <div
                      key={sp.id}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {sp.person}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              isOwedToMe
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            }`}
                          >
                            {isOwedToMe ? 'Owes you' : 'You owe'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {sp.description} • Total bill {formatCurrency(sp.totalBill, cur)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span
                          className={`text-base font-extrabold ${
                            isOwedToMe
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatCurrency(sp.splitAmount, cur)}
                        </span>
                        <button
                          onClick={() => settleSplit(sp.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-emerald-600 dark:hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Settle Up
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECTION B: STUDENT SAVINGS GOALS */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Student Savings Goals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Counts directly toward your 15% Student Savings bucket
            </p>
          </div>
          <button
            onClick={() => setShowGoalForm(!showGoalForm)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Goal
          </button>
        </div>

        {showGoalForm && (
          <form
            onSubmit={handleCreateGoal}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Goal Title</label>
              <input
                type="text"
                placeholder="e.g., Mechanical Keyboard"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Target ({cur})
              </label>
              <input
                type="number"
                min="100"
                placeholder="4000"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Target Date</label>
              <input
                type="text"
                placeholder="e.g., Apr 2027"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              Create Goal
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {goals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            return (
              <div
                key={goal.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: goal.color || '#10b981' }}
                      >
                        <Target className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          {goal.title}
                        </h3>
                        <span className="text-[11px] text-slate-400">Target: {goal.deadline}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteGoal(goal.id)}
                      className="text-slate-400 hover:text-rose-500 p-1"
                      title="Delete Goal"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-baseline justify-between text-xs mb-1.5">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {formatCurrency(goal.currentAmount, cur)} saved
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      of {formatCurrency(goal.targetAmount, cur)} ({pct}%)
                    </span>
                  </div>

                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-4">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: goal.color || '#10b981'
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => addFundsToGoal(goal.id, 250)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
                  >
                    + {cur}250
                  </button>
                  <button
                    onClick={() => addFundsToGoal(goal.id, 500)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors"
                  >
                    + {cur}500
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 11. PAGE 5: BUDGET SETUP & ONBOARDING (BudgetSetupPage.jsx)
// ============================================================================

const BudgetSetupPage = () => {
  const { settings, setSettings, resetToDemoData, reopenOnboarding, metrics } = useBudget();

  const [studentName, setStudentName] = useState(settings.studentName || '');
  const [totalAllowance, setTotalAllowance] = useState(String(settings.totalAllowance));
  const [fixedBills, setFixedBills] = useState(String(settings.fixedBills));
  const [cycleEndDate, setCycleEndDate] = useState(settings.cycleEndDate);
  const [currency, setCurrency] = useState(settings.currency || '₹');
  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    setStudentName(settings.studentName || '');
    setTotalAllowance(String(settings.totalAllowance));
    setFixedBills(String(settings.fixedBills));
    setCycleEndDate(settings.cycleEndDate);
    setCurrency(settings.currency || '₹');
  }, [settings]);

  const handleSave = (e) => {
    e.preventDefault();
    const allowanceNum = Math.max(0, parseFloat(totalAllowance) || 0);
    const fixedNum = Math.max(0, parseFloat(fixedBills) || 0);

    setSettings({
      studentName: studentName.trim() || 'Student',
      totalAllowance: allowanceNum,
      fixedBills: fixedNum,
      cycleEndDate: cycleEndDate || getRelativeDateStr(18),
      currency
    });

    setSavedBanner('Budget configuration updated! Your Safe-to-Spend limit is recalculated.');
    setTimeout(() => setSavedBanner(''), 3500);
  };

  const handleResetDemo = () => {
    resetToDemoData();
    setSavedBanner('Demo data restored with 16 realistic student transactions & goals.');
    setTimeout(() => setSavedBanner(''), 3500);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Budget Setup & Cycle Rules
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize your monthly allowance, fixed hostel/mess bills, and currency
        </p>
      </div>

      {savedBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-sm font-medium flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Your Name
            </label>
            <input
              type="text"
              placeholder="Enter your name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Currency Symbol
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['₹', '$', '€'].map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setCurrency(sym)}
                  className={`py-2.5 rounded-xl text-sm font-bold border transition-all ${
                    currency === sym
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Monthly / Cycle Allowance ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={totalAllowance}
              onChange={(e) => setTotalAllowance(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <span className="block text-[11px] text-slate-400 mt-1">
              Pocket money, stipend, or parental allowance
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Fixed Monthly Bills ({currency})
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={fixedBills}
              onChange={(e) => setFixedBills(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <span className="block text-[11px] text-slate-400 mt-1">
              Hostel rent, mess fee, or Wi-Fi deducted upfront
            </span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Next Allowance / Cycle End Date
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <input
              type="date"
              value={cycleEndDate}
              onChange={(e) => setCycleEndDate(e.target.value)}
              className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              Automatically computes{' '}
              <strong className="text-slate-900 dark:text-white">
                {calculateDaysRemaining(cycleEndDate)} days remaining
              </strong>
            </span>
          </div>
        </div>

        {/* Live Formula Preview */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-xs space-y-1">
          <p className="font-bold text-slate-800 dark:text-slate-200">
            Live Safe-to-Spend Formula Preview:
          </p>
          <p className="text-slate-500 dark:text-slate-400">
            ({formatCurrency(metrics.totalAvailable, currency)} Total Pool −{' '}
            {formatCurrency(metrics.fixedBills, currency)} Fixed Bills −{' '}
            {formatCurrency(metrics.totalVariableExpenses, currency)} Spent) ÷{' '}
            {metrics.daysRemaining} Days ={' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {formatCurrency(metrics.safeToSpendPerDay, currency)}/day
            </strong>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleResetDemo}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to Demo Data
            </button>

            <button
              type="button"
              onClick={reopenOnboarding}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors"
            >
              <Sparkle className="w-3.5 h-3.5" />
              Re-run First-Time Setup
            </button>
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 transition-all"
          >
            Save Budget Settings
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// 12. MAIN APP SHELL (App.jsx)
// ============================================================================

const AppShell = () => {
  const { isOnboarded, darkMode, setDarkMode, settings } = useBudget();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  if (!isOnboarded) {
    return <OnboardingScreen />;
  }

  const handleOpenNewTx = () => {
    setEditingTx(null);
    setQuickAddOpen(true);
  };

  const handleEditTx = (tx) => {
    setEditingTx(tx);
    setQuickAddOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Desktop Sidebar */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Mobile Top Header */}
      <header className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white">
            <Wallet className="w-4 h-4" />
          </div>
          <span className="font-bold text-base tracking-tight">UniWallet</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60">
            <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center uppercase">
              {(settings.studentName || 'S').slice(0, 1)}
            </span>
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 max-w-[90px] truncate">
              {settings.studentName || 'Student'}
            </span>
          </div>

          <button
            onClick={() => setDarkMode(!darkMode)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="md:pl-64 pb-24 md:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          {activeTab === 'dashboard' && (
            <DashboardPage
              onNavigate={setActiveTab}
              onOpenQuickAdd={handleOpenNewTx}
              onEditTx={handleEditTx}
            />
          )}
          {activeTab === 'transactions' && <TransactionsPage onEditTx={handleEditTx} />}
          {activeTab === 'analytics' && <AnalyticsPage />}
          {activeTab === 'splits-goals' && <SplitAndGoalsPage />}
          {activeTab === 'setup' && <BudgetSetupPage />}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <MobileNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Persistent Quick-Add Floating Action Button (+) */}
      <button
        onClick={handleOpenNewTx}
        aria-label="Quick Add Transaction"
        className="fixed bottom-20 md:bottom-8 right-5 sm:right-8 z-40 w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* Quick-Add / Edit Modal */}
      <QuickAddModal
        isOpen={quickAddOpen}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
        }}
        editingTx={editingTx}
      />
    </div>
  );
};

export default function App() {
  return (
    <BudgetProvider>
      <AppShell />
    </BudgetProvider>
  );
}