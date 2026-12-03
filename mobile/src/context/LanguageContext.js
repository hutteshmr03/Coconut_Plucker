import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const LANG_KEY = 'paddeli_language';

export const LANGUAGES = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳' },
];

const TRANSLATIONS = {
  en: {
    brand_name: 'Paddeli',
    brand_tagline: 'SKILLED HEIGHT WORK, ON DEMAND',
    tab_login: 'Log In',
    tab_signup: 'Sign Up',
    auth_otp_login_desc: 'Enter your registered Mobile Phone Number for instant login.',
    auth_mobile_label: 'Phone Number',
    auth_btn_send_otp: 'Log In',
    auth_admin_pass_label: 'Password',
    auth_admin_pass_placeholder: 'Enter administrator password',
    auth_btn_admin_login: 'Log In as Administrator',
    auth_btn_back: 'Back',
    nav_book_service: 'Book a Service',
    nav_my_bookings: 'My Bookings',
    nav_profile: 'Profile',
    nav_dashboard: 'Dashboard',
    nav_assigned_jobs: 'Assigned Jobs',
    nav_skills_safety: 'Skills & Safety Profile',
    nav_admin_overview: 'Dashboard',
    nav_scheduling: 'Region Scheduling',
    nav_analytics: 'Analytics & Reports',
    nav_all_bookings: 'All Bookings',
    nav_workforce: 'Professional Workforce',
    nav_catalog: 'Service Catalog',
    nav_safety_incidents: 'Safety & Incidents',
    nav_admin_management: 'Admins Management',
    nav_audit_trail: 'Platform Audit Trail',
    nav_super_profile: 'Security & Credentials',
    sign_out: 'Sign Out',
    wiz_step_1_title: 'Choose Service',
    wiz_next_step: 'Continue',
    wiz_tree_count: 'Number of Trees',
    wiz_address: 'Your Address',
    wiz_step_3_title: 'Choose Date',
    wiz_select_slot: 'Select Available Slot',
    wiz_customize_date: 'Customize Date',
    wiz_add_service: 'Add More Services',
    btn_back: 'Back',
    btn_save: 'Save Changes',
    signup_taluka: 'Taluka / District',
  },
  hi: {
    brand_name: 'पड्डेली (Paddeli)',
    brand_tagline: 'कुशल ऊंचाई कार्य, मांग पर उपलब्ध',
    tab_login: 'लॉग इन',
    tab_signup: 'साइन अप',
    auth_otp_login_desc: 'त्वरित लॉगिन के लिए अपना पंजीकृत मोबाइल नंबर दर्ज करें।',
    auth_mobile_label: 'फ़ोन नंबर',
    auth_btn_send_otp: 'लॉग इन करें',
    auth_admin_pass_label: 'पासवर्ड',
    auth_admin_pass_placeholder: 'पासवर्ड दर्ज करें',
    auth_btn_admin_login: 'एडमिन के रूप में लॉग इन करें',
    auth_btn_back: 'पीछे जाएं',
    nav_book_service: 'सेवा बुक करें',
    nav_my_bookings: 'मेरी बुकिंग',
    nav_profile: 'प्रोफ़ाइल',
    nav_dashboard: 'डैशबोर्ड',
    nav_assigned_jobs: 'सौंपे गए कार्य',
    nav_skills_safety: 'कौशल और सुरक्षा प्रोफ़ाइल',
    nav_admin_overview: 'डैशबोर्ड',
    nav_scheduling: 'क्षेत्रीय समय-सारणी',
    nav_analytics: 'एनालिटिक्स और रिपोर्ट्स',
    nav_all_bookings: 'सभी बुकिंग',
    nav_workforce: 'पेशेवर कार्यबल',
    nav_catalog: 'सेवा कैटलॉग',
    nav_safety_incidents: 'सुरक्षा और घटनाएं',
    nav_admin_management: 'एडमिन प्रबंधन',
    nav_audit_trail: 'ऑडिट ट्रेल',
    nav_super_profile: 'सुरक्षा और क्रेडेंशियल',
    sign_out: 'साइन आउट',
    wiz_step_1_title: 'सेवा चुनें',
    wiz_next_step: 'आगे बढ़ें',
    wiz_tree_count: 'पेड़ों की संख्या',
    wiz_address: 'आपका पता',
    wiz_step_3_title: 'तिथि चुनें',
    wiz_select_slot: 'उपलब्ध स्लॉट चुनें',
    wiz_customize_date: 'कस्टम तिथि',
    wiz_add_service: 'अधिक सेवाएं जोड़ें',
    btn_back: 'पीछे',
    btn_save: 'सहेजें',
    signup_taluka: 'तालुका / जिला',
  },
  mr: {
    brand_name: 'पड्डेली (Paddeli)',
    brand_tagline: 'कुशल उंचीवरील कामे, मागणीनुसार उपलब्ध',
    tab_login: 'लॉग इन',
    tab_signup: 'साइन अप',
    auth_otp_login_desc: 'त्वरित लॉगिनसाठी तुमचा नोंदणीकृत मोबाइल नंबर प्रविष्ट करा.',
    auth_mobile_label: 'फोन नंबर',
    auth_btn_send_otp: 'लॉग इन करा',
    auth_admin_pass_label: 'पासवर्ड',
    auth_admin_pass_placeholder: 'पासवर्ड प्रविष्ट करा',
    auth_btn_admin_login: 'व्यवस्थापक म्हणून लॉग इन करा',
    auth_btn_back: 'मागे जा',
    nav_book_service: 'सेवा बुक करा',
    nav_my_bookings: 'माझ्या बुकिंग्ज',
    nav_profile: 'प्रोफाइल',
    nav_dashboard: 'डॅशबोर्ड',
    nav_assigned_jobs: 'नेमलेली कामे',
    nav_skills_safety: 'कौशल्ये आणि सुरक्षा प्रोफाइल',
    nav_admin_overview: 'डॅशबोर्ड',
    nav_scheduling: 'प्रादेशिक वेळापत्रक',
    nav_analytics: 'विश्लेषण आणि अहवाल',
    nav_all_bookings: 'सर्व बुकिंग्ज',
    nav_workforce: 'व्यावसायिक कामगार',
    nav_catalog: 'सेवा यादी',
    nav_safety_incidents: 'सुरक्षा आणि घटना',
    nav_admin_management: 'अ‍ॅडमिन व्यवस्थापन',
    nav_audit_trail: 'ऑडिट ट्रेल',
    nav_super_profile: 'सुरक्षा आणि क्रेडेन्शियल्स',
    sign_out: 'साइन आउट',
    wiz_step_1_title: 'सेवा निवडा',
    wiz_next_step: 'पुढे जा',
    wiz_tree_count: 'झाडांची संख्या',
    wiz_address: 'तुमचा पत्ता',
    wiz_step_3_title: 'तारीख निवडा',
    wiz_select_slot: 'उपलब्ध स्लॉट निवडा',
    wiz_customize_date: 'इतर तारीख निवडा',
    wiz_add_service: 'अधिक सेवा जोडा',
    btn_back: 'मागे',
    btn_save: 'बदल जतन करा',
    signup_taluka: 'तालुका / जिल्हा',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');

  useEffect(() => {
    SecureStore.getItemAsync(LANG_KEY)
      .then((saved) => {
        if (saved && TRANSLATIONS[saved]) setLanguageState(saved);
      })
      .catch(() => {});
  }, []);

  const setLanguage = async (next) => {
    setLanguageState(next);
    try {
      await SecureStore.setItemAsync(LANG_KEY, next);
    } catch {}
  };

  const t = (key, fallback = null) => {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
