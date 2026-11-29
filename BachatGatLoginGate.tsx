import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  MessageSquarePlus,
  Clock
} from 'lucide-react';
import {
  BachatGatRole,
  DEFAULT_BG_DIRECTOR_ID,
  DEFAULT_BG_DIRECTOR_PASS,
  DEFAULT_BG_MEMBER_ID,
  DEFAULT_BG_MEMBER_PASS,
  isBgRoleUsingDefault,
  verifyBachatGatCredentials
} from '../utils/bachatGatAuthUtils';
import { AutoLogoutReason, getAutoLogoutMessage } from '../utils/sessionTimeout';

interface BachatGatLoginGateProps {
  groupName: string;
  lang?: 'mr' | 'en';
  autoLogoutReason?: AutoLogoutReason | null;
  onAuthenticated: (role: BachatGatRole, username: string) => void;
}

export const BachatGatLoginGate: React.FC<BachatGatLoginGateProps> = ({
  groupName,
  lang = 'mr',
  autoLogoutReason,
  onAuthenticated
}) => {
  const isMr = lang === 'mr';
  const autoLogoutMessage = getAutoLogoutMessage(autoLogoutReason, lang);

  const [selectedRole, setSelectedRole] = useState<BachatGatRole>('director');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isDirector = selectedRole === 'director';
  const usingDefault = isBgRoleUsingDefault(selectedRole);

  const handleRoleSwitch = (role: BachatGatRole) => {
    setSelectedRole(role);
    setLoginId('');
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);
  };

  const handleFillDefault = () => {
    setLoginId(isDirector ? DEFAULT_BG_DIRECTOR_ID : DEFAULT_BG_MEMBER_ID);
    setPassword(isDirector ? DEFAULT_BG_DIRECTOR_PASS : DEFAULT_BG_MEMBER_PASS);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!loginId.trim()) {
      setErrorMsg(isMr ? 'कृपया लॉगिन आयडी प्रविष्ट करा.' : 'Please enter Login ID.');
      return;
    }
    if (!password) {
      setErrorMsg(isMr ? 'कृपया पासवर्ड प्रविष्ट करा.' : 'Please enter password.');
      return;
    }

    if (verifyBachatGatCredentials(selectedRole, loginId, password)) {
      onAuthenticated(selectedRole, loginId.trim());
    } else {
      setErrorMsg(
        isMr
          ? `${isDirector ? 'संचालक' : 'सभासद'} लॉगिन आयडी किंवा पासवर्ड चुकीचा आहे.`
          : `Incorrect ${isDirector ? 'Director' : 'Member'} Login ID or password.`
      );
    }
  };

  return (
    <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
      {/* Left Role Explanation Column */}
      <div className="lg:col-span-6 bg-[#002247] text-white p-6 sm:p-10 flex flex-col justify-between space-y-6">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Users className="w-4 h-4" />
            <span>{isMr ? 'बचत गट स्वतंत्र प्रवेश नियंत्रण' : 'Bachat Gat Role-Based Access'}</span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug"
            style={{ textWrap: 'balance' }}
          >
            {groupName}
          </h1>
          <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
            {isMr
              ? 'बचत गट कामकाजाच्या सुरक्षिततेसाठी दोन स्वतंत्र लॉगिन व्यवस्था ठेवल्या आहेत. तुमच्या दर्जानुसार योग्य लॉगिन निवडा.'
              : 'Two separate logins protect Bachat Gat operations. Select your role to continue.'}
          </p>
        </div>

        {/* Two Roles Comparison */}
        <div className="border-t border-white/15 divide-y divide-white/10 text-xs sm:text-sm">
          <div className="py-4 space-y-1">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isMr ? '०१. संचालक लॉगिन (पूर्ण अपडेट अधिकार)' : '01. Director Login (Full Update Access)'}</span>
            </div>
            <p className="text-sky-100/85 text-xs leading-relaxed">
              {isMr
                ? 'सर्व ५० सभासद माहिती, मासिक व १२ महिने शेअर्स जमा, कर्ज वाटप, हप्ते, FD, डिविडंट, खर्च अपडेट करणे व सभासदांनी पाठवलेल्या अडचणी पाहणे.'
                : 'Full access to update members, shares, loans, FDs, dividends, expenses, and review member-submitted issues.'}
            </p>
          </div>

          <div className="py-4 space-y-1">
            <div className="flex items-center gap-2 font-bold text-emerald-300">
              <MessageSquarePlus className="w-4 h-4 shrink-0" />
              <span>{isMr ? '०२. सभासद लॉगिन (फक्त पाहणे व अडचण नोंद)' : '02. Member Login (View Only + Submit Issue)'}</span>
            </div>
            <p className="text-sky-100/85 text-xs leading-relaxed">
              {isMr
                ? 'केवळ खाते, शेअर्स, कर्ज, FD व पासबुक पाहण्यासाठी. कोणतेही बदल करण्याचा अधिकार नाही. काही अडचण असल्यास ती गोपनीयरीत्या फक्त संचालकांना सुचवता येते.'
                : 'Strictly read-only access to view balances and passbooks. Members can privately submit issues or suggestions visible only to the Director.'}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-white/10 text-[11px] text-sky-200/75 flex items-center justify-between">
          <span>{isMr ? 'तुळजापूर शाखा · ५० सभासद प्रणाली' : 'Tuljapur Branch · 50 Members'}</span>
          <span className="font-mono">Swami Vivekanand BG</span>
        </div>
      </div>

      {/* Right Login Form Column */}
      <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center bg-white">
        <div className="w-full max-w-md mx-auto space-y-5">
          {/* Role Selector Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => handleRoleSwitch('director')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isDirector
                  ? 'bg-[#002a54] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isMr ? 'संचालक लॉगिन' : 'Director Login'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRoleSwitch('member')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                !isDirector
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>{isMr ? 'सभासद लॉगिन' : 'Member Login'}</span>
            </button>
          </div>

          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-slate-900">
              {isDirector
                ? isMr ? 'संचालक प्रवेश (सर्व अपडेट अधिकार)' : 'Director Sign In'
                : isMr ? 'सभासद प्रवेश (फक्त पाहण्यासाठी)' : 'Member Sign In (View Only)'}
            </h2>
            <p className="text-xs text-slate-600">
              {isDirector
                ? isMr
                  ? 'सर्व माहिती अपडेट करण्यासाठी व सभासदांच्या अडचणी पाहण्यासाठी संचालक आयडी व पासवर्ड टाका.'
                  : 'Enter Director Login ID & password to manage and update Bachat Gat records.'
                : isMr
                  ? 'खाते माहिती व पासबुक पाहण्यासाठी आणि संचालकांकडे अडचण नोंदवण्यासाठी सभासद आयडी व पासवर्ड टाका.'
                  : 'Enter Member Login ID & password for view-only access and issue submission.'}
            </p>
          </div>

          {autoLogoutMessage && (
            <div
              role="status"
              className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-semibold"
            >
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{autoLogoutMessage}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="bg-login-id" className="block text-xs font-bold text-slate-700">
                {isDirector
                  ? isMr ? 'संचालक लॉगिन आयडी' : 'Director Login ID'
                  : isMr ? 'सभासद लॉगिन आयडी' : 'Member Login ID'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="bg-login-id"
                  type="text"
                  autoComplete="username"
                  value={loginId}
                  onChange={e => {
                    setLoginId(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={isDirector ? DEFAULT_BG_DIRECTOR_ID : DEFAULT_BG_MEMBER_ID}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bg-login-password" className="block text-xs font-bold text-slate-700">
                {isMr ? 'पासवर्ड' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="bg-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={isMr ? 'पासवर्ड प्रविष्ट करा' : 'Enter password'}
                  className="w-full min-h-[44px] pl-10 pr-11 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-900 focus:outline-none focus:border-[#002a54]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(prev => !prev)}
                  aria-label={showPassword ? (isMr ? 'पासवर्ड लपवा' : 'Hide password') : (isMr ? 'पासवर्ड पहा' : 'Show password')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className={`w-full min-h-[46px] px-4 py-2.5 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer ${
                isDirector
                  ? 'bg-[#002a54] hover:bg-[#083b6e]'
                  : 'bg-emerald-700 hover:bg-emerald-600'
              }`}
            >
              <span>
                {isDirector
                  ? isMr ? 'संचालक लॉगिन करा' : 'Sign In as Director'
                  : isMr ? 'सभासद लॉगिन करा (फक्त पहा)' : 'Sign In as Member'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Helper Strip */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            {usingDefault ? (
              <>
                <span>
                  {isMr ? 'डीफॉल्ट:' : 'Default:'}{' '}
                  <span className="font-mono tabular-nums font-bold text-slate-800">
                    {isDirector
                      ? `${DEFAULT_BG_DIRECTOR_ID} / ${DEFAULT_BG_DIRECTOR_PASS}`
                      : `${DEFAULT_BG_MEMBER_ID} / ${DEFAULT_BG_MEMBER_PASS}`}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleFillDefault}
                  className="text-[#002a54] hover:underline font-bold cursor-pointer"
                >
                  {isMr ? 'डीफॉल्ट भरा' : 'Fill Default'}
                </button>
              </>
            ) : (
              <span>
                {isMr
                  ? 'कस्टम लॉगिन व पासवर्ड सक्रिय आहे.'
                  : 'Custom login credentials active.'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            {isMr
              ? 'सत्र सुरक्षा: काम सुरू असल्यास कमाल ३० मिनिटे · काम नसल्यास ५ मिनिटांत ऑटो-लॉगआउट.'
              : 'Session security: 30 min max active · 5 min idle auto-logout.'}
          </p>
        </div>
      </div>
    </section>
  );
};
