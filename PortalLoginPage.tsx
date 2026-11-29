import React, { useState } from 'react';
import {
  Landmark,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Languages,
  KeyRound,
  Phone,
  RotateCcw,
  ShieldCheck,
  Users,
  Clock
} from 'lucide-react';
import {
  DEFAULT_PORTAL_LOGIN_ID,
  DEFAULT_PORTAL_PASSWORD,
  getPortalLoginId,
  getMaskedRecoveryMobile,
  isUsingDefaultCredentials,
  verifyPortalCredentials,
  updatePortalCredentials,
  verifyRecoveryMobile,
  generateMobileResetCode,
  resetPortalPasswordViaMobile,
  normalizeIndianMobile
} from '../utils/portalAuthUtils';
import { AutoLogoutReason, getAutoLogoutMessage } from '../utils/sessionTimeout';

interface PortalLoginPageProps {
  lang: 'mr' | 'en';
  onToggleLang: () => void;
  onLoginSuccess: (username: string, rememberMe: boolean) => void;
  onCredentialsChanged?: (newUsername: string) => void;
  onPasswordResetViaMobile?: (username: string, maskedMobile: string) => void;
  onOpenBachatGatDirect?: () => void;
  autoLogoutReason?: AutoLogoutReason | null;
}

type AuthPageMode = 'login' | 'change_password' | 'reset_mobile';

export const PortalLoginPage: React.FC<PortalLoginPageProps> = ({
  lang,
  onToggleLang,
  onLoginSuccess,
  onCredentialsChanged,
  onPasswordResetViaMobile,
  onOpenBachatGatDirect,
  autoLogoutReason
}) => {
  const isMr = lang === 'mr';
  const autoLogoutMessage = getAutoLogoutMessage(autoLogoutReason, lang);

  const [mode, setMode] = useState<AuthPageMode>('login');

  // Login form state
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);

  // Change password form state
  const [currentPwdInput, setCurrentPwdInput] = useState('');
  const [newLoginIdInput, setNewLoginIdInput] = useState(() => getPortalLoginId());
  const [newPwdInput, setNewPwdInput] = useState('');
  const [confirmPwdInput, setConfirmPwdInput] = useState('');
  const [showNewPwd, setShowNewPwd] = useState(false);

  // Mobile-based password reset state (for registered number 9028428009)
  const [resetMobileInput, setResetMobileInput] = useState('');
  const [isMobileVerified, setIsMobileVerified] = useState(false);
  const [generatedResetCode, setGeneratedResetCode] = useState('');
  const [enteredResetCode, setEnteredResetCode] = useState('');
  const [resetLoginIdInput, setResetLoginIdInput] = useState(() => getPortalLoginId());
  const [resetNewPwdInput, setResetNewPwdInput] = useState('');
  const [resetConfirmPwdInput, setResetConfirmPwdInput] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);

  const showDefaultHint = isUsingDefaultCredentials();
  const maskedMobile = getMaskedRecoveryMobile();

  const handlePasswordKeyCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const resetMobileFlowState = () => {
    setResetMobileInput('');
    setIsMobileVerified(false);
    setGeneratedResetCode('');
    setEnteredResetCode('');
    setResetLoginIdInput(getPortalLoginId());
    setResetNewPwdInput('');
    setResetConfirmPwdInput('');
    setShowResetPwd(false);
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!loginId.trim()) {
      setErrorMsg(isMr ? 'कृपया तुमचा लॉगिन आयडी प्रविष्ट करा.' : 'Please enter your Login ID.');
      return;
    }
    if (!password) {
      setErrorMsg(isMr ? 'कृपया पासवर्ड प्रविष्ट करा.' : 'Please enter your password.');
      return;
    }

    if (verifyPortalCredentials(loginId, password)) {
      setFailedAttempts(0);
      onLoginSuccess(loginId.trim(), rememberMe);
    } else {
      const nextCount = failedAttempts + 1;
      setFailedAttempts(nextCount);
      setErrorMsg(
        isMr
          ? `लॉगिन आयडी किंवा पासवर्ड चुकीचा आहे. कृपया पुन्हा तपासून टाका.${nextCount >= 2 && showDefaultHint ? ` (डीफॉल्ट: ${DEFAULT_PORTAL_LOGIN_ID} / ${DEFAULT_PORTAL_PASSWORD})` : ''}`
          : `Incorrect Login ID or password. Please try again.${nextCount >= 2 && showDefaultHint ? ` (Default: ${DEFAULT_PORTAL_LOGIN_ID} / ${DEFAULT_PORTAL_PASSWORD})` : ''}`
      );
    }
  };

  const handleFillDefault = () => {
    setLoginId(DEFAULT_PORTAL_LOGIN_ID);
    setPassword(DEFAULT_PORTAL_PASSWORD);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleUpdateCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPwdInput !== confirmPwdInput) {
      setErrorMsg(
        isMr
          ? 'नवीन पासवर्ड आणि खात्री पासवर्ड जुळत नाहीत.'
          : 'New password and confirmation password do not match.'
      );
      return;
    }

    const res = updatePortalCredentials({
      currentPassword: currentPwdInput,
      newUsername: newLoginIdInput,
      newPassword: newPwdInput
    });

    if (!res.ok) {
      setErrorMsg(isMr ? res.errorMr || 'त्रुटी आली.' : res.errorEn || 'Update failed.');
      return;
    }

    const savedId = newLoginIdInput.trim();
    onCredentialsChanged?.(savedId);
    setLoginId(savedId);
    setPassword('');
    setCurrentPwdInput('');
    setNewPwdInput('');
    setConfirmPwdInput('');
    setMode('login');
    setSuccessMsg(
      isMr
        ? `लॉगिन आयडी (${savedId}) व नवीन पासवर्ड यशस्वीरीत्या अपडेट झाला. कृपया नवीन पासवर्डने लॉगिन करा.`
        : `Credentials updated for "${savedId}". Please sign in with your new password.`
    );
  };

  const handleVerifyMobileForReset = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const normalized = normalizeIndianMobile(resetMobileInput);
    if (normalized.length !== 10) {
      setErrorMsg(
        isMr
          ? 'कृपया नोंदणीकृत १० अंकी मोबाईल नंबर प्रविष्ट करा.'
          : 'Please enter the registered 10-digit mobile number.'
      );
      return;
    }

    if (!verifyRecoveryMobile(normalized)) {
      setErrorMsg(
        isMr
          ? 'हा मोबाईल नंबर पासवर्ड रीसेटसाठी नोंदणीकृत नाही. कृपया अधिकृत मोबाईल नंबर प्रविष्ट करा.'
          : 'This mobile number does not match the registered recovery mobile.'
      );
      return;
    }

    const code = generateMobileResetCode();
    setGeneratedResetCode(code);
    setEnteredResetCode('');
    setResetLoginIdInput(getPortalLoginId());
    setIsMobileVerified(true);
  };

  const handleResetPasswordWithMobileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (enteredResetCode.trim() !== generatedResetCode) {
      setErrorMsg(
        isMr
          ? '६-अंकी पडताळणी कोड जुळत नाही. वर दाखवलेला अचूक कोड टाका.'
          : 'The 6-digit verification code does not match.'
      );
      return;
    }

    if (resetNewPwdInput !== resetConfirmPwdInput) {
      setErrorMsg(
        isMr
          ? 'नवीन पासवर्ड आणि खात्री पासवर्ड जुळत नाहीत.'
          : 'New password and confirmation password do not match.'
      );
      return;
    }

    const res = resetPortalPasswordViaMobile({
      mobileInput: resetMobileInput,
      newUsername: resetLoginIdInput,
      newPassword: resetNewPwdInput
    });

    if (!res.ok) {
      setErrorMsg(isMr ? res.errorMr || 'त्रुटी आली.' : res.errorEn || 'Reset failed.');
      return;
    }

    const updatedId = res.username || getPortalLoginId();
    onPasswordResetViaMobile?.(updatedId, maskedMobile);
    setLoginId(updatedId);
    setPassword('');
    resetMobileFlowState();
    setMode('login');
    setSuccessMsg(
      isMr
        ? `मोबाईल नंबर (${maskedMobile}) द्वारे पासवर्ड यशस्वीरीत्या रीसेट झाला! आता "${updatedId}" व नवीन पासवर्डने लॉगिन करा.`
        : `Password reset successfully via mobile (${maskedMobile}). Sign in as "${updatedId}".`
    );
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-slate-50 text-slate-900">
      {/* Left Institutional Brand & Operations Column */}
      <section className="lg:col-span-6 xl:col-span-7 bg-[#002247] text-white flex flex-col justify-between px-6 py-8 sm:px-12 sm:py-12 lg:px-16 lg:py-14 relative overflow-hidden">
        {/* Subtle geometric banking grid hairlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.14) 1px, transparent 1px)',
            backgroundSize: '64px 64px'
          }}
        />

        {/* Top Institutional Identity */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-white/10 border border-white/25 flex items-center justify-center shrink-0">
              <Landmark className="w-5 h-5 text-amber-300" />
            </div>
            <div className="text-xs sm:text-sm text-sky-100/90 font-medium">
              <span>{isMr ? 'स्वामी समर्थ बँकिंग पॉईंट' : 'Swami Samarth Banking Point'}</span>
              <span className="mx-2 text-sky-300/60" aria-hidden="true">·</span>
              <span>{isMr ? 'तुळजापूर शाखा' : 'Tuljapur Branch'}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-amber-300" />
            <span>{isMr ? 'English' : 'मराठी'}</span>
          </button>
        </div>

        {/* Center Main Brand Title: बँकिंग सेवा */}
        <div className="relative z-10 my-10 lg:my-0 max-w-2xl space-y-6">
          <div className="space-y-3">
            <p className="text-xs sm:text-sm font-medium text-amber-300 tracking-wide">
              {isMr ? 'ग्राहक सेवा केंद्र (CSP) ई-प्रणाली' : 'Customer Service Point (CSP) Portal'}
            </p>
            <h1
              className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {isMr ? 'बँकिंग सेवा' : 'Banking Seva'}
            </h1>
            <p className="text-sm sm:text-base text-sky-100/85 leading-relaxed max-w-xl">
              {isMr
                ? 'सर्व बँकिंग अर्ज व्यवस्थापन, कियोस्क व्यवहार ताळमेळ, दैनंदिन रोकड नोंद आणि स्वामी विवेकानंद बचत गट पासबुक प्रणालीसाठी अधिकृत ऑपरेटर प्रवेश.'
                : 'Authorized operator portal for banking application workflows, kiosk transaction reconciliation, daily cash ledger, and Bachat Gat passbook records.'}
            </p>
          </div>

          {/* Clean Editorial Numbered Scope List */}
          <ol className="border-t border-white/15 divide-y divide-white/10 text-xs sm:text-sm text-sky-100/90">
            <li className="py-3.5 flex items-baseline gap-4">
              <span className="font-mono tabular-nums text-amber-300 font-semibold shrink-0">01.</span>
              <span>
                {isMr
                  ? 'बँक व ग्रामपंचायत अर्ज नोंदणी, पावती आणि प्रमाणित A4 प्रिंट सेवा'
                  : 'Bank & Gram Panchayat application registry, receipts, and A4 printing'}
              </span>
            </li>
            <li className="py-3.5 flex items-baseline gap-4">
              <span className="font-mono tabular-nums text-amber-300 font-semibold shrink-0">02.</span>
              <span>
                {isMr
                  ? 'कियोस्क व्यवहार तपासणी (Pivot), पडताळणी व दैनंदिन रोकड ताळमेळ'
                  : 'Kiosk transaction Pivot audit, verification, and daily cash drawer tally'}
              </span>
            </li>
            <li className="py-3.5 flex items-baseline gap-4">
              <span className="font-mono tabular-nums text-amber-300 font-semibold shrink-0">03.</span>
              <span>
                {isMr
                  ? 'बचत गट हप्ता, कर्ज वाटप, डिजिटल पासबुक आणि एकत्रित PDF अहवाल'
                  : 'Bachat Gat shares, loan disbursement, digital passbook, and PDF reports'}
              </span>
            </li>
          </ol>
        </div>

        {/* Bottom Quiet Institutional Footer */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200/75 border-t border-white/10 pt-5">
          <span>{isMr ? 'सुरक्षित ऑपरेटर लॉगिन गेट' : 'Protected Operator Access Gate'}</span>
          <span className="font-mono tabular-nums">© 2026</span>
        </div>
      </section>

      {/* Right Full-Height Login & Password Form Column */}
      <main className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-6 py-8 sm:px-12 sm:py-12 bg-white border-t lg:border-t-0 lg:border-l border-slate-200">
        {/* Top Utility Row */}
        <div className="hidden lg:flex items-center justify-end">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5 text-[#002a54]" />
            <span>{isMr ? 'English' : 'मराठी'}</span>
          </button>
        </div>

        {/* Centered Authentication Form */}
        <div className="w-full max-w-md mx-auto my-auto py-4 space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#002a54]">
              <span>{isMr ? 'बँकिंग सेवा पोर्टल' : 'Banking Seva Portal'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {mode === 'login'
                  ? (isMr ? 'ऑपरेटर प्रवेश' : 'Operator Sign In')
                  : mode === 'reset_mobile'
                    ? (isMr ? 'मोबाईल रीसेट' : 'Mobile Recovery')
                    : (isMr ? 'पासवर्ड बदला' : 'Update Credentials')}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {mode === 'login'
                ? (isMr ? 'लॉगिन व पासवर्ड' : 'Login & Password')
                : mode === 'reset_mobile'
                  ? (isMr ? 'मोबाईलद्वारे पासवर्ड रीसेट' : 'Reset Password via Mobile')
                  : (isMr ? 'लॉगिन व पासवर्ड बदला' : 'Change Login & Password')}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'login'
                ? (isMr
                    ? 'बँकिंग सेवा प्रणाली उघडण्यासाठी तुमचा लॉगिन आयडी आणि पासवर्ड प्रविष्ट करा.'
                    : 'Enter your operator Login ID and password to access Banking Seva.')
                : mode === 'reset_mobile'
                  ? (isMr
                      ? `पासवर्ड रीसेट करण्यासाठी नोंदणीकृत मोबाईल नंबर (${maskedMobile}) प्रविष्ट करून सत्यापन करा.`
                      : `Enter your registered recovery mobile number (${maskedMobile}) to reset your password.`)
                  : (isMr
                      ? 'सध्याचा पासवर्ड तपासून नवीन लॉगिन आयडी व पासवर्ड सेट करा.'
                      : 'Verify your current password to set a new Login ID and password.')}
            </p>
          </div>

          {autoLogoutMessage && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs sm:text-sm font-semibold"
            >
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{autoLogoutMessage}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm font-medium"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="portal-login-id" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'लॉगिन आयडी / युजरनेम' : 'Login ID / Username'}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-login-id"
                    type="text"
                    autoFocus
                    autoComplete="username"
                    value={loginId}
                    onChange={(e) => {
                      setLoginId(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={isMr ? 'उदा. admin' : 'e.g. admin'}
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20 transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="portal-login-password" className="block text-xs font-bold text-slate-700">
                    {isMr ? 'पासवर्ड' : 'Password'}
                  </label>
                  {capsLockOn && (
                    <span className="text-[11px] font-semibold text-amber-700">
                      {isMr ? 'Caps Lock चालू आहे' : 'Caps Lock is on'}
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onKeyUp={handlePasswordKeyCheck}
                    onKeyDown={handlePasswordKeyCheck}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={isMr ? 'तुमचा पासवर्ड टाका' : 'Enter your password'}
                    className="w-full min-h-[46px] pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    aria-label={showPassword ? (isMr ? 'पासवर्ड लपवा' : 'Hide password') : (isMr ? 'पासवर्ड पहा' : 'Show password')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#002a54] focus:ring-[#002a54]"
                  />
                  <span>{isMr ? 'या डिव्हाइसवर लक्षात ठेवा' : 'Keep me signed in'}</span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      resetMobileFlowState();
                      setMode('reset_mobile');
                    }}
                    className="inline-flex items-center gap-1 text-[#002a54] hover:underline font-bold cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isMr ? 'पासवर्ड विसरलात?' : 'Forgot Password?'}</span>
                  </button>

                  <span className="text-slate-300" aria-hidden="true">|</span>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setNewLoginIdInput(getPortalLoginId());
                      setMode('change_password');
                    }}
                    className="inline-flex items-center gap-1 text-slate-700 hover:text-[#002a54] hover:underline font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{isMr ? 'पासवर्ड बदला' : 'Change'}</span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 bg-[#002a54] hover:bg-[#083b6e] text-white font-bold text-sm rounded-xl shadow-xs flex items-center justify-center gap-2 transition cursor-pointer focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#002a54]"
              >
                <span>{isMr ? 'बँकिंग सेवा मध्ये लॉगिन करा' : 'Sign In to Banking Seva'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'reset_mobile' && !isMobileVerified && (
            <form onSubmit={handleVerifyMobileForReset} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="portal-reset-mobile" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नोंदणीकृत १० अंकी मोबाईल नंबर' : 'Registered 10-Digit Mobile Number'}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-reset-mobile"
                    type="tel"
                    inputMode="numeric"
                    autoFocus
                    maxLength={14}
                    value={resetMobileInput}
                    onChange={(e) => {
                      setResetMobileInput(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={isMr ? 'नोंदणीकृत १० अंकी नंबर टाका' : 'Enter 10-digit mobile number'}
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono tabular-nums font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20 transition"
                  />
                </div>
                <p className="text-xs text-slate-500">
                  {isMr
                    ? `अधिकृत रीसेट नंबर: ${maskedMobile} (१० अंकी नंबर अचूक प्रविष्ट करा)`
                    : `Registered recovery mobile: ${maskedMobile}`}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    resetMobileFlowState();
                    setMode('login');
                  }}
                  className="min-h-[44px] px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap"
                >
                  {isMr ? 'मागे जा' : 'Back'}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 py-2.5 bg-[#002a54] hover:bg-[#083b6e] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <span>{isMr ? 'मोबाईल पडताळणी करा' : 'Verify Mobile Number'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {mode === 'reset_mobile' && isMobileVerified && (
            <form onSubmit={handleResetPasswordWithMobileSubmit} className="space-y-4" noValidate>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isMr ? `मोबाईल सत्यापित (${maskedMobile})` : `Mobile Verified (${maskedMobile})`}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setGeneratedResetCode(generateMobileResetCode())}
                    className="text-[#002a54] hover:underline font-bold cursor-pointer"
                  >
                    {isMr ? 'नवीन कोड' : 'New Code'}
                  </button>
                </div>
                <p className="text-xs text-slate-600">
                  {isMr ? '६-अंकी पडताळणी कोड:' : '6-digit verification code:'}{' '}
                  <span className="font-mono tabular-nums font-extrabold text-sm text-slate-900 tracking-wider">
                    {generatedResetCode}
                  </span>
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-reset-otp" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'वर दिलेला ६-अंकी पडताळणी कोड टाका' : 'Enter 6-Digit Verification Code'}
                </label>
                <input
                  id="portal-reset-otp"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  maxLength={6}
                  value={enteredResetCode}
                  onChange={(e) => {
                    setEnteredResetCode(e.target.value.replace(/\D/g, ''));
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••"
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-mono tabular-nums font-bold tracking-widest text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-reset-id" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'लॉगिन आयडी' : 'Login ID'}
                </label>
                <input
                  id="portal-reset-id"
                  type="text"
                  value={resetLoginIdInput}
                  onChange={(e) => setResetLoginIdInput(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-reset-new-pwd" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नवीन पासवर्ड' : 'New Password'}
                </label>
                <div className="relative">
                  <input
                    id="portal-reset-new-pwd"
                    type={showResetPwd ? 'text' : 'password'}
                    value={resetNewPwdInput}
                    onChange={(e) => setResetNewPwdInput(e.target.value)}
                    placeholder={isMr ? 'किमान ४ अक्षरे किंवा अंक' : 'Minimum 4 characters'}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPwd(prev => !prev)}
                    aria-label={showResetPwd ? (isMr ? 'पासवर्ड लपवा' : 'Hide password') : (isMr ? 'पासवर्ड पहा' : 'Show password')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                  >
                    {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-reset-confirm-pwd" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नवीन पासवर्ड पुन्हा टाका' : 'Confirm New Password'}
                </label>
                <input
                  id="portal-reset-confirm-pwd"
                  type={showResetPwd ? 'text' : 'password'}
                  value={resetConfirmPwdInput}
                  onChange={(e) => setResetConfirmPwdInput(e.target.value)}
                  placeholder={isMr ? 'खात्रीसाठी पुन्हा टाका' : 'Re-enter new password'}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    resetMobileFlowState();
                    setMode('login');
                  }}
                  className="min-h-[44px] px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap"
                >
                  {isMr ? 'रद्द करा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 py-2.5 bg-[#002a54] hover:bg-[#083b6e] text-white font-bold text-sm rounded-xl transition cursor-pointer"
                >
                  {isMr ? 'पासवर्ड रीसेट करा' : 'Reset Password'}
                </button>
              </div>
            </form>
          )}

          {mode === 'change_password' && (
            <form onSubmit={handleUpdateCredentialsSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="portal-current-password" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'सध्याचा पासवर्ड' : 'Current Password'}
                </label>
                <input
                  id="portal-current-password"
                  type="password"
                  autoFocus
                  value={currentPwdInput}
                  onChange={(e) => setCurrentPwdInput(e.target.value)}
                  placeholder={isMr ? 'सध्याचा पासवर्ड टाका' : 'Enter current password'}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-new-id" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नवीन लॉगिन आयडी' : 'New Login ID'}
                </label>
                <input
                  id="portal-new-id"
                  type="text"
                  value={newLoginIdInput}
                  onChange={(e) => setNewLoginIdInput(e.target.value)}
                  placeholder={isMr ? 'किमान ३ अक्षरे' : 'At least 3 characters'}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-new-password" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नवीन पासवर्ड' : 'New Password'}
                </label>
                <div className="relative">
                  <input
                    id="portal-new-password"
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPwdInput}
                    onChange={(e) => setNewPwdInput(e.target.value)}
                    placeholder={isMr ? 'किमान ४ अक्षरे किंवा अंक' : 'Minimum 4 characters'}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd(prev => !prev)}
                    aria-label={showNewPwd ? (isMr ? 'पासवर्ड लपवा' : 'Hide password') : (isMr ? 'पासवर्ड पहा' : 'Show password')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 rounded-lg cursor-pointer"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-confirm-password" className="block text-xs font-bold text-slate-700">
                  {isMr ? 'नवीन पासवर्ड पुन्हा टाका' : 'Confirm New Password'}
                </label>
                <input
                  id="portal-confirm-password"
                  type={showNewPwd ? 'text' : 'password'}
                  value={confirmPwdInput}
                  onChange={(e) => setConfirmPwdInput(e.target.value)}
                  placeholder={isMr ? 'खात्रीसाठी पुन्हा टाका' : 'Re-enter new password'}
                  className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54] focus-visible:ring-2 focus-visible:ring-[#002a54]/20"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className="min-h-[44px] px-4 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap"
                >
                  {isMr ? 'मागे जा' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-4 py-2.5 bg-[#002a54] hover:bg-[#083b6e] text-white font-bold text-sm rounded-xl transition cursor-pointer"
                >
                  {isMr ? 'नवीन पासवर्ड सेव्ह करा' : 'Save New Credentials'}
                </button>
              </div>
            </form>
          )}

          {/* Helper row for first-time operator access */}
          {mode === 'login' && (
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                {showDefaultHint ? (
                  <>
                    <span>
                      {isMr ? 'प्रथम प्रवेश:' : 'Default access:'}{' '}
                      <span className="font-mono tabular-nums font-semibold text-slate-800">
                        {DEFAULT_PORTAL_LOGIN_ID} / {DEFAULT_PORTAL_PASSWORD}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={handleFillDefault}
                      className="text-[#002a54] hover:underline font-bold cursor-pointer whitespace-nowrap"
                    >
                      {isMr ? 'डीफॉल्ट भरा' : 'Fill Default'}
                    </button>
                  </>
                ) : (
                  <span>
                    {isMr
                      ? `रीसेट मोबाईल: ${maskedMobile} सक्रिय आहे`
                      : `Recovery mobile ${maskedMobile} active`}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-500">
                {isMr
                  ? 'सत्र सुरक्षा: काम सुरू असल्यास कमाल ३० मिनिटे · काम नसल्यास ५ मिनिटांत ऑटो-लॉगआउट.'
                  : 'Session security: 30 min max active · 5 min idle auto-logout.'}
              </p>

              {onOpenBachatGatDirect && (
                <button
                  type="button"
                  onClick={onOpenBachatGatDirect}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      {isMr
                        ? 'बचत गट मेनू उघडा (संचालक / सभासद लॉगिन)'
                        : 'Open Bachat Gat Menu (Director / Member Login)'}
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Quiet Attribution */}
        <div className="pt-6 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>{isMr ? 'बँकिंग सेवा · तुळजापूर' : 'Banking Seva · Tuljapur'}</span>
          <span>{isMr ? 'संचालक नियंत्रण प्रणाली' : 'Operator Control Portal'}</span>
        </div>
      </main>
    </div>
  );
};
