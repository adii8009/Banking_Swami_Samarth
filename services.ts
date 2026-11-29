import { ServiceDefinition } from '../types/banking';

export const BANKING_SERVICES: ServiceDefinition[] = [
  // ===================== A. खातेविषयक सेवा (Account Services) =====================
  {
    id: 'kyc_update',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'KYC अपडेट (Re-KYC)',
    titleEn: 'KYC Update',
    descriptionMr: 'खात्याचे केवायसी (ओळख व पत्ता पुरावा) नियमानुसार अद्ययावत करणे.',
    iconName: 'UserCheck',
    requiredDocsMr: ['आधार कार्ड झेरॉक्स (स्वयंसाक्षांकित)', 'PAN कार्ड झेरॉक्स', 'पासपोर्ट साईझ २ रंगीत फोटो', 'बँक पासबुक पहिल्या पानाची झेरॉक्स'],
    formalSubjectMr: 'बचत खात्याचे KYC (ओळख व पत्ता पुरावा) अद्ययावत करण्याबाबत.',
    formalLetterBodyMr: 'माझे आपल्या स्टेट बँक ऑफ इंडिया शाखा तुळजापूर येथे बचत खाते असून, रिझर्व्ह बँकेच्या नियमानुसार खात्याचे नियमित KYC अपडेट करणे आवश्यक आहे. तरी मी सोबत माझे आधार कार्ड व पॅन कार्ड जोडत असून माझ्या खात्याचे KYC त्वरित अपडेट करावे ही नम्र विनंती.',
    specialFields: [
      { id: 'aadhaarNo', labelMr: 'आधार कार्ड क्रमांक', labelEn: 'Aadhaar Number', type: 'text', placeholderMr: 'उदा. XXXX-XXXX-XXXX (शेवटचे ४ अंक अनिवार्य)', required: true },
      { id: 'panNo', labelMr: 'पॅन कार्ड क्रमांक', labelEn: 'PAN Card Number', type: 'text', placeholderMr: 'उदा. ABCDE1234F', required: false },
      { id: 'occupation', labelMr: 'व्यवसाय / उपजीविकेचे साधन', labelEn: 'Occupation', type: 'text', placeholderMr: 'उदा. शेतकरी / व्यापारी / नोकरी', required: true },
      { id: 'annualIncome', labelMr: 'वार्षिक उत्पन्न (अंदाजे)', labelEn: 'Annual Income', type: 'text', placeholderMr: 'उदा. रु. २,००,०००/-', required: true }
    ]
  },
  {
    id: 'aadhaar_linking',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'आधार लिंकिंग व NPCI मॅपिंग',
    titleEn: 'Aadhaar Linking & NPCI Mapping',
    descriptionMr: 'बँक खात्याशी आधार कार्ड लिंक करणे व सरकारी अनुदानासाठी NPCI जोडणी.',
    iconName: 'Fingerprint',
    requiredDocsMr: ['आधार कार्ड मूळ प्रत व झेरॉक्स', 'बँक पासबुक झेरॉक्स', 'मोबाईल नंबर चालू असणे'],
    formalSubjectMr: 'बचत खात्याशी आधार कार्ड लिंक करणे व NPCI DBT मॅपिंग बाबत.',
    formalLetterBodyMr: 'माझे आपल्या तुळजापूर शाखेतील बचत खात्याशी माझे आधार कार्ड लिंक करून DBT (थेट लाभ हस्तांतरण / सरकारी अनुदान) साठी NPCI सर्वरवर मॅप करण्यात यावे ही विनंती. मी माझा आधार संमती फॉर्म सोबत जोडत आहे.',
    specialFields: [
      { id: 'aadhaarNumber', labelMr: '१२ अंकी आधार क्रमांक', labelEn: '12-digit Aadhaar No', type: 'text', placeholderMr: 'XXXX XXXX XXXX', required: true },
      { id: 'dbtConsent', labelMr: 'सरकारी अनुदान (DBT) याच खात्यात हवे का?', labelEn: 'Receive DBT in this account?', type: 'select', options: [{ value: 'yes', labelMr: 'होय, याच खात्यात DBT हवे (NPCI Link)', labelEn: 'Yes, Map NPCI' }, { value: 'no', labelMr: 'नाही, फक्त ओळख पुराव्यासाठी लिंक करा', labelEn: 'No, only link' }], required: true }
    ]
  },
  {
    id: 'pan_linking',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'PAN कार्ड लिंकिंग',
    titleEn: 'PAN Card Linking',
    descriptionMr: 'आयकर नियमानुसार बँक खात्याशी पॅन कार्ड लिंक करणे.',
    iconName: 'CreditCard',
    requiredDocsMr: ['पॅन कार्ड मूळ प्रत व स्वाक्षरी केलेली झेरॉक्स', 'बँक पासबुक प्रत'],
    formalSubjectMr: 'बचत/चालू खात्याशी पॅन (PAN) कार्ड नोंदणी करण्याबाबत.',
    formalLetterBodyMr: 'माझे आपल्या बँकेत खाते असून आयकर नियमांचे पालन करण्यासाठी मी माझे पॅन कार्ड बँक खात्याशी लिंक करू इच्छितो. कृपया माझ्या खात्यात पॅन नोंद त्वरित अद्ययावत करावी.',
    specialFields: [
      { id: 'panCardNumber', labelMr: '१० अंकी पॅन क्रमांक', labelEn: '10-digit PAN Number', type: 'text', placeholderMr: 'ABCDE1234F', required: true },
      { id: 'panCardName', labelMr: 'पॅन कार्डवरील तंतोतंत नाव', labelEn: 'Name on PAN Card', type: 'text', placeholderMr: 'उदा. GANESH RAMRAO PATIL', required: true }
    ]
  },
  {
    id: 'mobile_update',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'मोबाईल नंबर अपडेट / बदल',
    titleEn: 'Mobile Number Update',
    descriptionMr: 'बँक खात्याशी नवीन मोबाईल नंबर लिंक करणे किंवा जुना नंबर बदलणे.',
    iconName: 'Smartphone',
    requiredDocsMr: ['आधार कार्ड झेरॉक्स', 'नवीन सिम कार्ड सक्रिय असल्याचा पुरावा', 'बँक पासबुक झेरॉक्स'],
    formalSubjectMr: 'बँक खात्याशी नवीन मोबाईल क्रमांक नोंदणी / बदल करण्याबाबत.',
    formalLetterBodyMr: 'माझ्या खात्याशी पूर्वी जोडलेला मोबाईल नंबर बंद झाल्यामुळे/बदलल्यामुळे व्यवहारांचे SMS व OTP मिळत नाहीत. तरी माझ्या खात्याशी माझा नवीन मोबाईल नंबर त्वरित लिंक करावा ही नम्र विनंती.',
    specialFields: [
      { id: 'oldMobile', labelMr: 'जुना नोंदणीकृत मोबाईल नंबर', labelEn: 'Old Registered Mobile', type: 'text', placeholderMr: 'जुना नंबर (माहित नसल्यास अज्ञात लिहा)' },
      { id: 'newMobile', labelMr: 'नवीन जोडायचा मोबाईल नंबर', labelEn: 'New Mobile Number', type: 'text', placeholderMr: '१० अंकी नवीन मोबाईल नंबर', required: true },
      { id: 'reasonChange', labelMr: 'नंबर बदलण्याचे कारण', labelEn: 'Reason for change', type: 'select', options: [
        { value: 'sim_lost', labelMr: 'जुने सिम कार्ड हरवले / बंद झाले', labelEn: 'Old SIM Lost' },
        { value: 'new_number', labelMr: 'नवीन नंबर कायमस्वरूपी सुरू केला', labelEn: 'New Primary Number' },
        { value: 'otp_issue', labelMr: 'पूर्वीच्या नंबरवर OTP येत नाही', labelEn: 'Not receiving OTP' }
      ], required: true }
    ]
  },
  {
    id: 'name_address_correction',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'नाव व पत्ता दुरुस्ती',
    titleEn: 'Name & Address Correction',
    descriptionMr: 'बँक रेकॉर्डमधील नाव, आडनाव, लग्नानंतरचे नाव अथवा पत्त्यातील दुरुस्ती.',
    iconName: 'Edit3',
    requiredDocsMr: ['आधार कार्ड / मतदान ओळखपत्र / पासपोर्ट', 'विवाह नोंदणी प्रमाणपत्र किंवा गॅझेट (नाव बदल असल्यास)', 'लाईट बिल किंवा रहिवासी दाखला (पत्ता बदल असल्यास)'],
    formalSubjectMr: 'बँक खात्यातील नाव / पत्ता दुरुस्ती करण्याबाबत.',
    formalLetterBodyMr: 'माझ्या बँक खात्यात सध्या नोंद असलेले नाव/पत्ता चुकीचा असून शासकीय पुराव्यानुसार दुरुस्त करणे आवश्यक आहे. सोबत कायदेशीर कागदपत्रे जोडली आहेत. कृपया बँक नोंदवहीत योग्य दुरुस्ती करावी.',
    specialFields: [
      { id: 'correctionType', labelMr: 'दुरुस्तीचा प्रकार', labelEn: 'Correction Type', type: 'select', options: [
        { value: 'address_only', labelMr: 'फक्त पत्ता दुरुस्ती / बदल', labelEn: 'Address Only' },
        { value: 'spelling_name', labelMr: 'नावातील अक्षरांची चूक (Spelling)', labelEn: 'Name Spelling' },
        { value: 'marriage_name', labelMr: 'लग्नानंतरचे नाव बदल', labelEn: 'Post-Marriage Name Change' },
        { value: 'both', labelMr: 'नाव व पत्ता दोन्ही बदल', labelEn: 'Both Name & Address' }
      ], required: true },
      { id: 'correctedName', labelMr: 'दुरुस्त / नवीन पूर्ण नाव', labelEn: 'Corrected / New Full Name', type: 'text', placeholderMr: 'उदा. सौ. अनिता गणेश पाटील' },
      { id: 'newAddress', labelMr: 'नवीन संपूर्ण पत्ता पिनकोडसह', labelEn: 'New Full Address with PIN', type: 'textarea', placeholderMr: 'घर क्र., गल्ली, तुळजापूर, जि. धाराशिव - ४१३६०१', required: true }
    ]
  },
  {
    id: 'account_transfer',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'खाते हस्तांतरण (Account Transfer)',
    titleEn: 'Account Transfer to Another Branch',
    descriptionMr: 'खाते दुसऱ्या SBI शाखेत स्थलांतरित करणे किंवा इतर शाखेतून तुळजापूर शाखेत आणणे.',
    iconName: 'ArrowRightLeft',
    requiredDocsMr: ['नवीन पत्त्याचा पुरावा', 'आधार कार्ड झेरॉक्स', 'बँक पासबुक मूळ प्रत', 'न वापरलेले चेकबुक (असल्यास)'],
    formalSubjectMr: 'बचत खाते दुसऱ्या शाखेत हस्तांतरित करण्याबाबत.',
    formalLetterBodyMr: 'माझे स्थानांतरण / निवासस्थान बदल झाल्यामुळे मला तुळजापूर शाखेतील माझे खाते नवीन शाखेत हस्तांतरित करावयाचे आहे. कृपया माझे खाते संबंधित शाखेत वर्ग करावे.',
    specialFields: [
      { id: 'targetBranchName', labelMr: 'हस्तांतरित करावयाच्या शाखेचे नाव', labelEn: 'Target Branch Name', type: 'text', placeholderMr: 'उदा. स्टेट बँक ऑफ इंडिया उस्मानाबाद मुख्य शाखा', required: true },
      { id: 'targetBranchCode', labelMr: 'लक्ष्य शाखा कोड (Branch Code/IFSC)', labelEn: 'Branch Code / IFSC', type: 'text', placeholderMr: 'उदा. SBIN0000445', required: true },
      { id: 'transferReason', labelMr: 'हस्तांतरणाचे कारण', labelEn: 'Reason for Transfer', type: 'text', placeholderMr: 'उदा. नोकरी / शिक्षण / कायमस्वरूपी स्थलांतर', required: true }
    ]
  },
  {
    id: 'bank_statement',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'बँक स्टेटमेंट अर्ज',
    titleEn: 'Bank Statement Request',
    descriptionMr: 'कर्ज, व्हिसा, ऑडिट किंवा आयकर परताव्यासाठी अधिकृत बँक स्टेटमेंट मिळवणे.',
    iconName: 'FileText',
    requiredDocsMr: ['आधार कार्ड किंवा ओळख पुरावा', 'बँक पासबुक'],
    formalSubjectMr: 'बचत/चालू खात्याचे अधिकृत बँक स्टेटमेंट मिळण्याबाबत.',
    formalLetterBodyMr: 'मला खालील कालावधीसाठी अधिकृत बँक स्टेटमेंट (शाखा शिक्का व स्वाक्षरीसह) आवश्यक आहे. तरी कृपया मला लवकरात लवकर स्टेटमेंट उपलब्ध करून द्यावे.',
    specialFields: [
      { id: 'fromDate', labelMr: 'या तारखेपासून (From Date)', labelEn: 'From Date', type: 'date', required: true },
      { id: 'toDate', labelMr: 'या तारखेपर्यंत (To Date)', labelEn: 'To Date', type: 'date', required: true },
      { id: 'statementPurpose', labelMr: 'स्टेटमेंटचा उद्देश', labelEn: 'Purpose', type: 'select', options: [
        { value: 'loan', labelMr: 'कर्ज अर्ज (Home/Personal/Agri Loan)', labelEn: 'Loan Application' },
        { value: 'itr', labelMr: 'आयकर (ITR) / CA ऑडिटसाठी', labelEn: 'Tax / Audit' },
        { value: 'visa_passport', labelMr: 'व्हिसा / पासपोर्ट कामासाठी', labelEn: 'Visa / Passport' },
        { value: 'scholarship', labelMr: 'विद्यार्थी शिष्यवृत्ती / शैक्षणिक', labelEn: 'Scholarship' },
        { value: 'personal', labelMr: 'वैयक्तिक नोंदीसाठी', labelEn: 'Personal Record' }
      ], required: true }
    ]
  },
  {
    id: 'nominee_registration',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'नॉमिनी (वारसदार) नोंदणी / बदल',
    titleEn: 'Nominee Registration / Modification',
    descriptionMr: 'खात्यासाठी वारसदाराचे नाव नोंदवणे किंवा विद्यमान वारसदारात बदल करणे (Form DA-1).',
    iconName: 'Users',
    requiredDocsMr: ['नॉमिनीचे आधार कार्ड झेरॉक्स', 'नॉमिनी अल्पवयीन असल्यास जन्म दाखला', 'खातेदाराचे ओळखपत्र'],
    formalSubjectMr: 'बँक खात्यावर वारसदार (Nominee) नोंदणी / फेरबदल करण्याबाबत.',
    formalLetterBodyMr: 'बँकिंग नियमांनुसार माझ्या बचत खात्यावर मला खालील व्यक्तीची वारसदार (Nominee - Form DA1) म्हणून नोंद करावयाची आहे. तरी कृपया ही नोंद बँक प्रणालीत स्वीकृत करावी.',
    specialFields: [
      { id: 'nomineeName', labelMr: 'वारसदाराचे (Nominee) पूर्ण नाव', labelEn: 'Nominee Full Name', type: 'text', placeholderMr: 'उदा. सौ. सुनीता रमेश पाटील', required: true },
      { id: 'nomineeRelation', labelMr: 'खातेदाराशी असलेले नाते', labelEn: 'Relationship with Account Holder', type: 'select', options: [
        { value: 'wife', labelMr: 'पत्नी (Wife)', labelEn: 'Wife' },
        { value: 'husband', labelMr: 'पती (Husband)', labelEn: 'Husband' },
        { value: 'son', labelMr: 'मुलगा (Son)', labelEn: 'Son' },
        { value: 'daughter', labelMr: 'मुलगी (Daughter)', labelEn: 'Daughter' },
        { value: 'mother', labelMr: 'आई (Mother)', labelEn: 'Mother' },
        { value: 'father', labelMr: 'वडील (Father)', labelEn: 'Father' },
        { value: 'other', labelMr: 'इतर कायदेशीर वारसदार', labelEn: 'Other' }
      ], required: true },
      { id: 'nomineeDob', labelMr: 'वारसदाराची जन्मतारीख / वय', labelEn: 'Nominee Date of Birth / Age', type: 'text', placeholderMr: 'उदा. वय ३२ वर्षे / दि. १५/०६/१९९४', required: true },
      { id: 'nomineeAddress', labelMr: 'वारसदाराचा पत्ता', labelEn: 'Nominee Address', type: 'text', placeholderMr: 'खातेदाराप्रमाणेच / वेगळा असल्यास नमूद करा', required: true }
    ]
  },
  {
    id: 'dormant_account_activation',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'निष्क्रिय (Dormant/Inoperative) खाते सक्रिय करणे',
    titleEn: 'Dormant Account Re-activation',
    descriptionMr: 'दीर्घकाळ व्यवहार न झाल्यामुळे निष्क्रिय झालेले खाते पुन्हा चालू करणे.',
    iconName: 'ShieldAlert',
    requiredDocsMr: ['नवीन Re-KYC कागदपत्रे (आधार + पॅन)', 'पासपोर्ट फोटो २ नग', 'कमीत कमी रु. १००/- चा रोख व्यवहार जमा करणे'],
    formalSubjectMr: 'निष्क्रिय (Inoperative/Dormant) झालेले बचत खाते पुन्हा सक्रिय करण्याबाबत.',
    formalLetterBodyMr: 'माझ्या खात्यातून बऱ्याच कालावधीपासून व्यवहार न झाल्याने खाते निष्क्रिय (Dormant) झाले आहे. मी आता नियमित व्यवहार सुरू करू इच्छित असून सोबत ताजी KYC कागदपत्रे जोडली आहेत. कृपया खाते तत्काळ सक्रिय करावे.',
    specialFields: [
      { id: 'lastTxnDate', labelMr: 'अंदाजे शेवटचा व्यवहार कधी केला होता?', labelEn: 'Approx. Last Transaction Date', type: 'text', placeholderMr: 'उदा. सुमारे २ वर्षांपूर्वी / २०२४ मध्ये' },
      { id: 'reasonInactivity', labelMr: 'दीर्घकाळ व्यवहार न होण्याचे कारण', labelEn: 'Reason for Inactivity', type: 'text', placeholderMr: 'उदा. परगावी वास्तव्यास होतो / आजारपण', required: true }
    ]
  },
  {
    id: 'frozen_account_resolution',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'गोठविलेले खाते (Frozen/Hold) समस्या निवारण',
    titleEn: 'Frozen / Hold Account Resolution',
    descriptionMr: 'बँकेने व्यवहारांवर घातलेली तात्पुरती स्थगिती (Debit Freeze / Hold) उठवणे.',
    iconName: 'Lock',
    requiredDocsMr: ['मूळ आधार व पॅन कार्ड', 'उत्पन्नाचा वैध पुरावा', 'संबंधित व्यवहार स्पष्टीकरण पत्र'],
    formalSubjectMr: 'बचत खात्यावरील डेबिट फ्रीझ / होल्ड (Debit Freeze/Stop) उठवण्याबाबत.',
    formalLetterBodyMr: 'माझ्या खात्यातून अचानक व्यवहार होत नसून खात्यावर फ्रीझ/होल्ड असल्याचे दिसून येत आहे. मी बँकेचे सर्व नियम पाळत असून आवश्यक ते सर्व पुरावे देत आहे. कृपया खात्यावरील निर्बंध तात्काळ हटवून व्यवहार सुरू करावेत.',
    specialFields: [
      { id: 'freezeReasonGiven', labelMr: 'बँकेकडून समजलेले फ्रीझचे कारण (माहित असल्यास)', labelEn: 'Reason informed by bank', type: 'text', placeholderMr: 'उदा. KYC अपूर्ण / संशयास्पद व्यवहार चौकशी / सायबर सेल नोटीस' },
      { id: 'customerDeclaration', labelMr: 'खातेदाराची हमी व खुलासा', labelEn: 'Customer Declaration', type: 'textarea', placeholderMr: 'खात्यातील सर्व व्यवहार माझे अधिकृत असून मी सर्व चौकशीस सहकार्य करण्यास तयार आहे.', required: true }
    ]
  },
  {
    id: 'account_closure',
    category: 'account',
    categoryNameMr: 'खातेविषयक सेवा',
    categoryNameEn: 'Account Services',
    titleMr: 'खाते कायमचे बंद करणे (Account Closure)',
    titleEn: 'Account Closure Request',
    descriptionMr: 'बँक खाते बंद करून शिल्लक रक्कम रोख किंवा दुसऱ्या खात्यात मिळवणे.',
    iconName: 'XCircle',
    requiredDocsMr: ['मूळ पासबुक जमा करणे', 'न वापरलेले सर्व चेक व चेकबुक जमा करणे', 'ATM कार्ड तोडून बँकेत जमा करणे', 'आधार कार्ड झेरॉक्स'],
    formalSubjectMr: 'बचत/चालू खाते कायमस्वरूपी बंद करून शिल्लक रक्कम मिळण्याबाबत.',
    formalLetterBodyMr: 'माझे वैयक्तिक कारणास्तव यापुढे सदर खाते चालू ठेवणे शक्य नाही. मी माझे पासबुक, चेकबुक व एटीएम कार्ड बँकेत परत जमा करत आहे. कृपया माझ्या खात्यातील शिल्लक रक्कम मला रोख / माझ्या दुसऱ्या खात्यात RTGS द्वारे वर्ग करावी व खाते बंद करावे.',
    specialFields: [
      { id: 'closureReason', labelMr: 'खाते बंद करण्याचे मुख्य कारण', labelEn: 'Reason for Closure', type: 'select', options: [
        { value: 'relocation', labelMr: 'दुसऱ्या शहरात स्थलांतर', labelEn: 'Relocation' },
        { value: 'multiple_accounts', labelMr: 'अनेक खाती असल्यामुळे आवश्यकता नाही', labelEn: 'Multiple Accounts' },
        { value: 'minimum_balance', labelMr: 'किमान शिल्लक दंड टाळण्यासाठी', labelEn: 'Min balance charges' },
        { value: 'other', labelMr: 'वैयक्तिक कारण', labelEn: 'Personal Reason' }
      ], required: true },
      { id: 'balancePayoutMode', labelMr: 'शिल्लक रक्कम कशी हवी?', labelEn: 'Balance Payout Mode', type: 'select', options: [
        { value: 'cash', labelMr: 'रोख रक्कम स्वरूपात (काउंटरवर)', labelEn: 'In Cash' },
        { value: 'other_bank_transfer', labelMr: 'माझ्या दुसऱ्या बँक खात्यात ट्रान्सफर (NEFT/RTGS)', labelEn: 'Transfer to another bank' }
      ], required: true },
      { id: 'alternateAccountDetails', labelMr: 'दुसऱ्या खात्याचा तपशील (ट्रान्सफर असल्यास)', labelEn: 'Alternate Account No & IFSC', type: 'text', placeholderMr: 'बँकेचे नाव, खाते क्र., IFSC कोड' }
    ]
  },

  // ===================== B. कार्ड व चेक सेवा (Card & Cheque Services) =====================
  {
    id: 'new_atm_card',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'नवीन ATM / डेबिट कार्ड अर्ज',
    titleEn: 'New ATM / Debit Card Request',
    descriptionMr: 'नवीन RuPay / Visa / Global चिप कार्डसाठी अर्ज करणे.',
    iconName: 'CreditCard',
    requiredDocsMr: ['बँक पासबुक झेरॉक्स', 'आधार कार्ड झेरॉक्स', 'मोबाईल नंबर नोंदणीकृत असणे आवश्यक'],
    formalSubjectMr: 'बचत खात्यासाठी नवीन ATM / डेबिट कार्ड मिळण्याबाबत.',
    formalLetterBodyMr: 'माझ्या बचत खात्यावर मला दैनंदिन आर्थिक व्यवहारांसाठी नवीन ATM कार्ड हवे आहे. तरी मला चिप व पिन सुरक्षा असलेले नवीन RuPay/Visa डेबिट कार्ड माझ्या नोंदणीकृत पत्यावर पाठवण्यात यावे ही विनंती.',
    specialFields: [
      { id: 'cardTypeRequested', labelMr: 'कार्डचा प्रकार (Card Variant)', labelEn: 'Card Type', type: 'select', options: [
        { value: 'rupay_global', labelMr: 'SBI RuPay Global Debit Card (Recommended)', labelEn: 'RuPay Global' },
        { value: 'visa_classic', labelMr: 'SBI Visa Classic / Global', labelEn: 'Visa Classic' },
        { value: 'mastercard_global', labelMr: 'SBI MasterCard Global', labelEn: 'MasterCard Global' },
        { value: 'rupay_kisan', labelMr: 'SBI RuPay Kisan Credit Card (KCC)', labelEn: 'Kisan Card' }
      ], required: true },
      { id: 'nameOnCard', labelMr: 'कार्डावर हवे असलेले नाव', labelEn: 'Name to be printed on Card', type: 'text', placeholderMr: 'उदा. GANESH R PATIL', required: true },
      { id: 'deliveryPreference', labelMr: 'कार्ड डिलिव्हरी कुठे हवी?', labelEn: 'Delivery Preference', type: 'select', options: [
        { value: 'home_address', labelMr: 'माझ्या घरच्या पत्त्यावर (स्पीड पोस्टने)', labelEn: 'Home Address via Speed Post' },
        { value: 'branch', labelMr: 'तुळजापूर बँक शाखेत जमा करा', labelEn: 'Collect from Tuljapur Branch' }
      ], required: true }
    ]
  },
  {
    id: 'atm_card_block',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'ATM कार्ड तातडीने ब्लॉक करणे (Card Block)',
    titleEn: 'Immediate ATM Card Blocking',
    descriptionMr: 'कार्ड हरवल्यास किंवा चोरी झाल्यास आर्थिक फसवणूक टाळण्यासाठी तात्काळ ब्लॉक करणे.',
    iconName: 'ShieldOff',
    priority: 'urgent',
    requiredDocsMr: ['ओळख पुरावा (आधार / पॅन)', 'बँक खाते क्रमांक'],
    formalSubjectMr: 'तातडीची सूचना: ATM / डेबिट कार्ड त्वरित ब्लॉक (Hotlist) करण्याबाबत.',
    formalLetterBodyMr: 'अत्यंत तातडीची बाब म्हणून कळवतो की माझे खालील नमूद ATM कार्ड हरवले/चोरीस गेले आहे. गैरवापर अथवा आर्थिक फसवणूक टाळण्यासाठी हे कार्ड तात्काळ सर्व व्यवहारांसाठी कायमचे ब्लॉक करावे ही अत्यंत नम्र विनंती.',
    specialFields: [
      { id: 'cardLastDigits', labelMr: 'ATM कार्डाचे शेवटचे ४ अंक (माहित असल्यास)', labelEn: 'Card Last 4 Digits', type: 'text', placeholderMr: 'उदा. XXXX-XXXX-XXXX-4589' },
      { id: 'incidentDate', labelMr: 'घटना घडल्याची तारीख व वेळ', labelEn: 'Date & Time of Incident', type: 'text', placeholderMr: 'उदा. आज सकाळी १०:३० वा.', required: true },
      { id: 'blockReason', labelMr: 'ब्लॉक करण्याचे कारण', labelEn: 'Reason for blocking', type: 'select', options: [
        { value: 'lost', labelMr: 'कार्ड हरवले / गहाळ झाले', labelEn: 'Lost' },
        { value: 'stolen', labelMr: 'कार्ड चोरीस गेले / पाकीट मारले', labelEn: 'Stolen' },
        { value: 'atm_swallowed', labelMr: 'ATM मशिनने कार्ड आत ओढून घेतले व बाहेर आले नाही', labelEn: 'Swallowed by ATM' },
        { value: 'fraud_attempt', labelMr: 'संशयास्पद व्यवहाराचा SMS आला (सायबर फसवणूक शंका)', labelEn: 'Fraud Attempt' }
      ], required: true },
      { id: 'replacementWanted', labelMr: 'नवीन कार्ड त्वरित हवे का?', labelEn: 'Want Replacement Card?', type: 'select', options: [
        { value: 'yes', labelMr: 'होय, ब्लॉक करून नवीन कार्ड पाठवा', labelEn: 'Yes, Issue New Card' },
        { value: 'no', labelMr: 'नाही, सध्या फक्त ब्लॉक करा', labelEn: 'Only Block' }
      ], required: true }
    ]
  },
  {
    id: 'atm_pin_issue',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'ATM PIN विसरणे / ग्रीन पिन (PIN Reset)',
    titleEn: 'ATM PIN Reset / Green PIN Assistance',
    descriptionMr: 'ATM पासवर्ड विसरल्यास नवीन Green PIN तयार करणे किंवा रिसेट करणे.',
    iconName: 'Key',
    requiredDocsMr: ['बँक पासबुक', 'ATM कार्ड', 'नोंदणीकृत मोबाईल नंबर (OTP साठी)'],
    formalSubjectMr: 'ATM कार्डाचा PIN विसरल्यामुळे Green PIN / रिसेट मिळण्याबाबत.',
    formalLetterBodyMr: 'माझ्या ATM कार्डाचा पिन मी विसरलो असून सलग ३ वेळा चुकीचा पिन टाकल्याने कार्ड लॉक झाले आहे. तरी मला नवीन पिन तयार करण्यासाठी OTP / Green PIN सहाय्य करावे ही विनंती.',
    specialFields: [
      { id: 'pinProblemType', labelMr: 'समस्येचे स्वरूप', labelEn: 'Issue Type', type: 'select', options: [
        { value: 'forgot_pin', labelMr: 'पिन पूर्णपणे विसरलो आहे', labelEn: 'Forgot PIN' },
        { value: 'locked_card', labelMr: 'चुकीचा पिन टाकल्याने कार्ड २४ तास लॉक झाले', labelEn: 'Card Locked' },
        { value: 'green_pin_otp', labelMr: 'ग्रीन पिनसाठी SMS द्वारे OTP येत नाही', labelEn: 'Green PIN OTP not received' }
      ], required: true }
    ]
  },
  {
    id: 'lost_card_complaint',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'हरवलेल्या कार्डाची तक्रार व नोंद',
    titleEn: 'Lost Card Formal Grievance',
    descriptionMr: 'ATM कार्ड सार्वजनिक ठिकाणी हरवल्याची अधिकृत नोंद व बँक सुरक्षा पत्र.',
    iconName: 'AlertTriangle',
    requiredDocsMr: ['पोलीस तक्रार नोंद (NCR - रक्कम गेली असल्यास)', 'आधार कार्ड झेरॉक्स', 'पासबुक प्रत'],
    formalSubjectMr: 'ATM / डेबिट कार्ड हरवल्याबाबत अधिकृत तक्रार व संरक्षण पत्र.',
    formalLetterBodyMr: 'माझे एटीएम कार्ड तुळजापूर शहर परिसरात प्रवासादरम्यान हरवले असून मी याची माहिती बँकेस देत आहे. सदर कार्डवरून कोणत्याही अनधिकृत व्यवहाराची जबाबदारी माझ्यावर नसावी व कार्ड बंद करून सुरक्षा द्यावी.',
    specialFields: [
      { id: 'lostLocation', labelMr: 'कार्ड हरवल्याचे ठिकाण / परिसर', labelEn: 'Location where card was lost', type: 'text', placeholderMr: 'उदा. तुळजापूर बस स्टँड जवळ', required: true },
      { id: 'anyUnauthorizedTxn', labelMr: 'कोणताही अनाधिकृत व्यवहार झाला का?', labelEn: 'Any Unauthorized Transaction?', type: 'select', options: [
        { value: 'no', labelMr: 'नाही, कोणतीही रक्कम कट झालेली नाही (सुरक्षित)', labelEn: 'No money lost' },
        { value: 'yes', labelMr: 'होय, फसवणुकीने रक्कम कापली गेली आहे (तक्रार आवश्यक)', labelEn: 'Yes, money debited' }
      ], required: true }
    ]
  },
  {
    id: 'new_passbook',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'नवीन पासबुक वाटप (New Passbook)',
    titleEn: 'New Passbook Issuance',
    descriptionMr: 'नवीन खाते उघडल्यानंतर किंवा पहिले पासबुक मिळण्यासाठी अर्ज.',
    iconName: 'BookOpen',
    requiredDocsMr: ['खाते उघडल्याची पावती / स्वागत पत्र', 'आधार कार्ड झेरॉक्स', '१ पासपोर्ट साईझ फोटो'],
    formalSubjectMr: 'नवीन बचत खात्यासाठी अधिकृत बँक पासबुक मिळण्याबाबत.',
    formalLetterBodyMr: 'माझे आपल्या तुळजापूर शाखेत नुकतेच खाते उघडण्यात आले आहे. व्यवहारांची नियमित नोंद ठेवण्यासाठी मला बँक पासबुक आवश्यक आहे. तरी मला फोटो साक्षांकित करून नवीन पासबुक द्यावे ही नम्र विनंती.',
    specialFields: [
      { id: 'accountOpenDate', labelMr: 'खाते उघडल्याची अंदाजे तारीख', labelEn: 'Account Opening Date', type: 'date', required: false }
    ]
  },
  {
    id: 'passbook_update',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'पासबुक प्रिंट व अपडेट (Passbook Entry)',
    titleEn: 'Passbook Printing / Update',
    descriptionMr: 'पासबुक प्रिंटिंग कियोस्क (Swayam Machine) बारकोड नोंदणी व व्यवहार प्रिंट.',
    iconName: 'Printer',
    requiredDocsMr: ['सध्याचे मूळ पासबुक'],
    formalSubjectMr: 'पासबुकवरील बारकोड अपडेट व प्रलंबित व्यवहारांची छपाई करण्याबाबत.',
    formalLetterBodyMr: 'माझ्या पासबुकवरील बारकोड खराब झाल्याने स्वयंचलित कियोस्क (Swayam Barcode Kiosk) मशीनवर पासबुक प्रिंट होत नाही. तरी पासबुकवर नवीन बारकोड चिकटवून मागील सर्व नोंदी प्रिंट करून द्याव्यात.',
    specialFields: [
      { id: 'passbookIssue', labelMr: 'पासबुकमधील समस्या', labelEn: 'Passbook Issue', type: 'select', options: [
        { value: 'barcode_damaged', labelMr: 'बारकोड फाटला / घासून खराब झाला', labelEn: 'Barcode Damaged' },
        { value: 'machine_reject', labelMr: 'मशीन पासबुक स्वीकारत नाही', labelEn: 'Kiosk Machine Reject' },
        { value: 'pages_full', labelMr: 'पासबुकची सर्व पाने भरली आहेत', labelEn: 'Pages Exhausted' }
      ], required: true }
    ]
  },
  {
    id: 'duplicate_passbook',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'डुप्लिकेट पासबुक अर्ज (Duplicate Passbook)',
    titleEn: 'Duplicate Passbook Request',
    descriptionMr: 'पासबुक गहाळ, हरवले किंवा खराब झाल्यामुळे पर्यायी डुप्लिकेट पासबुक मिळवणे.',
    iconName: 'Copy',
    requiredDocsMr: ['आधार कार्ड झेरॉक्स', '१ पासपोर्ट फोटो', 'हरवल्याचे स्वयंघोषणापत्र'],
    formalSubjectMr: 'मूळ पासबुक गहाळ झाल्यामुळे डुप्लिकेट पासबुक मिळण्याबाबत.',
    formalLetterBodyMr: 'माझे मूळ पासबुक घरात शोधूनही सापडत नसून गहाळ झाले आहे. तरी शासकीय व वैयक्तिक कामासाठी मला नवीन डुप्लिकेट पासबुक देण्याची कृपा करावी. यासाठी लागणारे सेवा शुल्क माझ्या खात्यातून वजा करावे.',
    specialFields: [
      { id: 'passbookLostReason', labelMr: 'पासबुक गहाळ झाल्याचे कारण', labelEn: 'Reason for Duplicate', type: 'select', options: [
        { value: 'misplaced_home', labelMr: 'घरात / प्रवासात गहाळ झाले', labelEn: 'Misplaced' },
        { value: 'damaged_water', labelMr: 'पाण्याने किंवा पावसात भिजून खराब झाले', labelEn: 'Damaged by Water' },
        { value: 'torn_burnt', labelMr: 'फाटून / जळून नष्ट झाले', labelEn: 'Torn / Destroyed' }
      ], required: true }
    ]
  },
  {
    id: 'new_cheque_book',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'नवीन चेकबुक अर्ज (New Cheque Book)',
    titleEn: 'New Cheque Book Request',
    descriptionMr: 'व्यवहारांसाठी २५ / ५० पानांचे नवीन पर्सनलाईज्ड चेकबुक मागवणे.',
    iconName: 'Book',
    requiredDocsMr: ['बँक पासबुक झेरॉक्स', 'आधार कार्ड झेरॉक्स', 'खात्यात किमान शिल्लक असणे आवश्यक'],
    formalSubjectMr: 'बचत/चालू खात्यासाठी नवीन चेकबुक मिळण्याबाबत.',
    formalLetterBodyMr: 'माझ्या खात्यातील मागील चेकबुक पूर्णपणे संपले आहे. मला व्यावसायिक व इतर व्यवहारांसाठी नवीन चेकबुक आवश्यक आहे. कृपया माझे नाव छापलेले नवीन चेकबुक माझ्या नोंदणीकृत पत्त्यावर पाठवावे.',
    specialFields: [
      { id: 'chequeLeaves', labelMr: 'चेक पानांची संख्या (Number of Leaves)', labelEn: 'Cheque Leaves', type: 'select', options: [
        { value: '25_leaves', labelMr: '२५ पानांकडे (वैयक्तिक खात्यासाठी)', labelEn: '25 Leaves' },
        { value: '50_leaves', labelMr: '५० पानांकडे (चालू/व्यापारी खात्यासाठी)', labelEn: '50 Leaves' },
        { value: '100_leaves', labelMr: '१०० पानांकडे', labelEn: '100 Leaves' }
      ], required: true },
      { id: 'chequeDeliveryType', labelMr: 'चेकबुक डिलिव्हरी', labelEn: 'Delivery Type', type: 'select', options: [
        { value: 'postal_speed_post', labelMr: 'नोंदणीकृत घरच्या पत्त्यावर (Speed Post)', labelEn: 'Registered Home Address' },
        { value: 'collect_branch', labelMr: 'तुळजापूर शाखेतून प्रत्यक्ष घेणे', labelEn: 'Collect from Branch' }
      ], required: true }
    ]
  },
  {
    id: 'stop_cheque_payment',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'चेक पेमेंट थांबवणे (Stop Payment of Cheque)',
    titleEn: 'Stop Cheque Payment Instruction',
    descriptionMr: 'दिलेला चेक हरवला किंवा वाद निर्माण झाल्यास पेमेंट तातडीने थांबवणे.',
    iconName: 'Ban',
    priority: 'urgent',
    requiredDocsMr: ['चेकचा तपशील (क्रमांक / तारीख)', 'खातेदाराची स्वाक्षरी'],
    formalSubjectMr: 'तातडीची सूचना: जारी केलेल्या चेकचे पेमेंट थांबवण्याबाबत (Stop Payment).',
    formalLetterBodyMr: 'मी खालील नमूद केलेला चेक जारी केला होता. परंतु सदर चेक गहाळ झाल्यामुळे / व्यवहारात तफावत निर्माण झाल्यामुळे बँकेने या चेकचे पेमेंट त्वरित थांबवावे (Stop Payment लागू करावे). नंतर या चेकचे क्लिअरन्स करू नये.',
    specialFields: [
      { id: 'chequeNumber', labelMr: '६ अंकी चेक क्रमांक', labelEn: '6-digit Cheque Number', type: 'text', placeholderMr: 'उदा. 458921', required: true },
      { id: 'chequeDate', labelMr: 'चेकवर टाकलेली तारीख', labelEn: 'Date on Cheque', type: 'date', required: true },
      { id: 'chequeAmount', labelMr: 'चेकची रक्कम (रुपये)', labelEn: 'Cheque Amount (Rs.)', type: 'number', placeholderMr: 'उदा. २५०००', required: true },
      { id: 'payeeName', labelMr: 'ज्याच्या नावे चेक दिला त्याचे नाव (Payee Name)', labelEn: 'In favor of (Payee Name)', type: 'text', placeholderMr: 'उदा. तुळजाभवानी हार्डवेअर', required: true },
      { id: 'stopReason', labelMr: 'पेमेंट थांबवण्याचे कारण', labelEn: 'Reason to stop payment', type: 'select', options: [
        { value: 'cheque_lost', labelMr: 'चेक हरवला / गहाळ झाला', labelEn: 'Cheque Lost' },
        { value: 'deal_cancelled', labelMr: 'ज्या कामासाठी दिला तो व्यवहार रद्द झाला', labelEn: 'Deal Cancelled' },
        { value: 'wrong_amount', labelMr: 'चुकीची रक्कम किंवा तारीख टाकली गेली', labelEn: 'Wrong Amount/Date' }
      ], required: true }
    ]
  },
  {
    id: 'cheque_clearance_tracking',
    category: 'card_cheque',
    categoryNameMr: 'कार्ड व चेक सेवा',
    categoryNameEn: 'Card & Cheque Services',
    titleMr: 'चेक क्लिअरन्स माहिती व चौकशी',
    titleEn: 'Cheque Clearance Status Tracking',
    descriptionMr: 'खात्यात भरलेला चेक अजून क्लिअर का झाला नाही याची स्थिती तपासणे.',
    iconName: 'Clock',
    requiredDocsMr: ['चेक जमा केल्याची पावती / पे-इन-स्लिप (Pay-in-slip counterfoil)'],
    formalSubjectMr: 'खात्यात जमा केलेल्या चेकच्या क्लिअरन्स स्थितीबाबत चौकशी.',
    formalLetterBodyMr: 'मी खालील नमूद चेक माझ्या खात्यात जमा केला होता. परंतु अद्याप खात्यात रक्कम जमा झालेली नाही. तरी सदर चेक पास झाला की बाऊन्स झाला याची माहिती द्यावी.',
    specialFields: [
      { id: 'depositDate', labelMr: 'चेक बँकेत जमा केल्याची तारीख', labelEn: 'Deposit Date', type: 'date', required: true },
      { id: 'depositedChequeNo', labelMr: 'जमा केलेला चेक क्रमांक', labelEn: 'Cheque Number', type: 'text', placeholderMr: 'उदा. 874512', required: true },
      { id: 'depositedAmount', labelMr: 'चेकची रक्कम', labelEn: 'Amount in Rs.', type: 'number', placeholderMr: 'उदा. १५०००', required: true },
      { id: 'draweeBank', labelMr: 'ज्या बँकेचा चेक होता त्या बँकेचे नाव', labelEn: 'Drawee Bank Name', type: 'text', placeholderMr: 'उदा. बँक ऑफ महाराष्ट्र तुळजापूर' }
    ]
  },

  // ===================== C. डिजिटल बँकिंग व इतर सेवा =====================
  {
    id: 'mobile_banking_yono',
    category: 'digital',
    categoryNameMr: 'डिजिटल बँकिंग सेवा',
    categoryNameEn: 'Digital Banking',
    titleMr: 'मोबाईल बँकिंग (YONO SBI) ॲक्टिव्हेशन',
    titleEn: 'Mobile Banking / YONO SBI Activation',
    descriptionMr: 'SBI YONO ॲप सुरू करणे, युझरनेम पासवर्ड मार्गदर्शन व तांत्रिक अडचण दूर करणे.',
    iconName: 'Smartphone',
    requiredDocsMr: ['चालू ATM कार्ड व पिन', 'खात्याशी जोडलेले सिम कार्ड त्याच फोनमध्ये असणे', 'आधार कार्ड'],
    formalSubjectMr: 'YONO SBI मोबाईल बँकिंग सेवा सुरू करण्याबाबत / तांत्रिक मार्गदर्शन.',
    formalLetterBodyMr: 'मला माझ्या मोबाईल फोनवर YONO SBI ॲप वापरून बँकिंग व्यवहार करावयाचे आहेत. परंतु ॲप नोंदणी करताना तांत्रिक अडचण येत आहे. तरी कृपया माझी मोबाईल बँकिंग सुविधा सुरू करून द्यावी.',
    specialFields: [
      { id: 'handsetType', labelMr: 'मोबाईलचा प्रकार', labelEn: 'Smartphone Type', type: 'select', options: [
        { value: 'android', labelMr: 'Android फोन (उदा. Samsung, Realme, Redmi)', labelEn: 'Android' },
        { value: 'iphone', labelMr: 'Apple iPhone (iOS)', labelEn: 'iPhone (iOS)' }
      ], required: true },
      { id: 'yonoError', labelMr: 'येणारी मुख्य अडचण', labelEn: 'Error encountered', type: 'text', placeholderMr: 'उदा. सिम व्हेरिफिकेशन फेल / M-PIN विसरलो' }
    ]
  },
  {
    id: 'internet_banking',
    category: 'digital',
    categoryNameMr: 'डिजिटल बँकिंग सेवा',
    categoryNameEn: 'Digital Banking',
    titleMr: 'इंटरनेट बँकिंग (INB) नोंदणी',
    titleEn: 'Internet Banking Registration',
    descriptionMr: 'ऑनलाइन संगणकावरून बँकिंग करण्यासाठी INB युझरनेम व पासवर्ड मिळवणे.',
    iconName: 'Globe',
    requiredDocsMr: ['बँक पासबुक', 'ATM कार्ड', 'ईमेल आयडी व मोबाईल क्रमांक'],
    formalSubjectMr: 'बचत खात्यासाठी इंटरनेट बँकिंग (INB) सुविधा उपलब्ध करण्याबाबत.',
    formalLetterBodyMr: 'मला इंटरनेट बँकिंगद्वारे व्यवहार (NEFT, RTGS, Tax Payment) करावयाचे आहेत. तरी मला SBI Retail Internet Banking सुविधा देऊन Pre-printed Kit (PPK) किंवा ऑनलाइन नोंदणी मंजुरी द्यावी.',
    specialFields: [
      { id: 'accessRights', labelMr: 'व्यवहाराचे अधिकार कोणते हवेत?', labelEn: 'Access Rights Required', type: 'select', options: [
        { value: 'full_transaction', labelMr: 'पूर्ण आर्थिक व्यवहार अधिकार (Full Transaction Rights)', labelEn: 'Full Transaction Rights' },
        { value: 'view_only', labelMr: 'फक्त पाहण्याचे अधिकार (Limited / View Only)', labelEn: 'View Only' }
      ], required: true }
    ]
  },
  {
    id: 'upi_services',
    category: 'digital',
    categoryNameMr: 'डिजिटल बँकिंग सेवा',
    categoryNameEn: 'Digital Banking',
    titleMr: 'UPI सेवा (Google Pay, PhonePe, Paytm)',
    titleEn: 'UPI Service Assistance / Reset',
    descriptionMr: 'UPI आयडी सुरू करणे, UPI PIN समस्या दूर करणे किंवा दैनिक मर्यादा बदलणे.',
    iconName: 'Zap',
    requiredDocsMr: ['सक्रिय ATM कार्ड', 'बँकेत नोंद असलेला मोबाईल क्रमांक'],
    formalSubjectMr: 'खात्यावर UPI सुविधा सुरू करणे / UPI पिन समस्येबाबत.',
    formalLetterBodyMr: 'माझ्या खात्यावरून PhonePe, Google Pay किंवा BHIM ॲपद्वारे UPI व्यवहार करताना त्रुटी येत आहे. तरी माझ्या खात्याची UPI सेवा सुरळीत चालण्यासाठी तांत्रिक सहाय्य मिळावे.',
    specialFields: [
      { id: 'upiAppUsed', labelMr: 'वापरत असलेले UPI ॲप', labelEn: 'UPI App used', type: 'select', options: [
        { value: 'phonepe', labelMr: 'PhonePe', labelEn: 'PhonePe' },
        { value: 'gpay', labelMr: 'Google Pay (GPay)', labelEn: 'Google Pay' },
        { value: 'paytm', labelMr: 'Paytm UPI', labelEn: 'Paytm' },
        { value: 'bhim_sbi', labelMr: 'BHIM SBI Pay', labelEn: 'BHIM SBI Pay' }
      ], required: true },
      { id: 'upiIssueDesc', labelMr: 'नेमकी कोणती अडचण येत आहे?', labelEn: 'Specific UPI Issue', type: 'text', placeholderMr: 'उदा. UPI PIN तयार होत नाही / लिमिट एक्झॉस्ट' }
    ]
  },
  {
    id: 'qr_code_services',
    category: 'digital',
    categoryNameMr: 'डिजिटल बँकिंग सेवा',
    categoryNameEn: 'Digital Banking',
    titleMr: 'व्यापारी QR कोड सेवा (SBI Soundbox / QR)',
    titleEn: 'Merchant QR Code / Soundbox Request',
    descriptionMr: 'दुकानदार व व्यापाऱ्यांसाठी ग्राहकांकडून पैसे स्वीकारण्यास SBI चा अधिकृत QR कोड.',
    iconName: 'QrCode',
    requiredDocsMr: ['दुकानाचे गुमास्ता / उद्यम आधार नोंदणी', 'चालू किंवा बचत खाते पासबुक', 'पॅन कार्ड व आधार कार्ड'],
    formalSubjectMr: 'दुकानासाठी स्टेट बँक ऑफ इंडिया व्यापारी QR कोड व ध्वनीपेटी (Soundbox) मिळण्याबाबत.',
    formalLetterBodyMr: 'माझे तुळजापूर शहरात दुकान/व्यवसाय असून ग्राहकांकडून ऑनलाइन पैसे स्वीकारण्यासाठी मला SBI मर्चंट QR कोड व मराठी ऑडिओ अलर्ट देणारा Soundbox हवा आहे. तरी मला त्वरित QR किट उपलब्ध करून द्यावे.',
    specialFields: [
      { id: 'shopName', labelMr: 'दुकानाचे / व्यवसायाचे नाव', labelEn: 'Shop / Business Name', type: 'text', placeholderMr: 'उदा. श्री स्वामी समर्थ किराणा स्टोअर्स', required: true },
      { id: 'businessType', labelMr: 'व्यवसायाचे स्वरूप', labelEn: 'Business Type', type: 'text', placeholderMr: 'उदा. किराणा / मेडिकल / हॉटेल / कापड दुकान', required: true },
      { id: 'soundboxNeeded', labelMr: 'ध्वनीपेटी (Soundbox) हवी का?', labelEn: 'Soundbox Required?', type: 'select', options: [
        { value: 'yes_soundbox', labelMr: 'होय, QR कोड + मराठी व्हॉईस बॉक्स हवा', labelEn: 'Yes, QR + Marathi Voice Soundbox' },
        { value: 'qr_standee_only', labelMr: 'फक्त प्लास्टिक QR स्टँडी हवी', labelEn: 'Only QR Standee' }
      ], required: true }
    ]
  },
  {
    id: 'password_reset_guidance',
    category: 'digital',
    categoryNameMr: 'डिजिटल बँकिंग सेवा',
    categoryNameEn: 'Digital Banking',
    titleMr: 'पासवर्ड रिसेट मार्गदर्शन व सहाय्य',
    titleEn: 'Password Reset & Login Assistance',
    descriptionMr: 'नेटबँकिंग प्रोफाइल पासवर्ड किंवा लॉगिन पासवर्ड विसरल्यास मार्गदर्शित रिसेट.',
    iconName: 'Lock',
    requiredDocsMr: ['ATM कार्ड व पिन', 'नोंदणीकृत मोबाईल नंबर', 'सुरक्षा प्रश्नांची उत्तरे (माहित असल्यास)'],
    formalSubjectMr: 'इंटरनेट बँकिंग लॉगिन / प्रोफाईल पासवर्ड रिसेट करण्याबाबत.',
    formalLetterBodyMr: 'मी माझा इंटरनेट बँकिंग लॉगिन अथवा प्रोफाईल पासवर्ड विसरलो असून ३ वेळा चुकीचा पासवर्ड टाकल्याने प्रोफाईल लॉक झाली आहे. तरी कृपया पासवर्ड रिसेट लिंक जनरेट करावी किंवा पासवर्ड री-इश्यू करावा.',
    specialFields: [
      { id: 'inbUsername', labelMr: 'इंटरनेट बँकिंग युझरनेम (माहित असल्यास)', labelEn: 'INB Username', type: 'text', placeholderMr: 'उदा. ganesh1992' }
    ]
  },

  // ===================== D. तक्रार निवारण सेवा (Grievances) =====================
  {
    id: 'atm_complaint',
    category: 'grievance',
    categoryNameMr: 'तक्रार निवारण सेवा',
    categoryNameEn: 'Grievance Redressal',
    titleMr: 'ATM तक्रार (पैसे न निघता खात्यातून वजा)',
    titleEn: 'ATM Cash Not Dispensed Grievance',
    descriptionMr: 'ATM मधून रोख पैसे बाहेर न पडता खात्यातून रक्कम कापली गेल्यास परतावा अर्ज.',
    iconName: 'AlertOctagon',
    priority: 'urgent',
    requiredDocsMr: ['ATM स्लिप (जर मशिनने दिली असेल तर)', 'बँक पासबुक झेरॉक्स', 'मोबाईलवर आलेला SMS स्क्रीनशॉट'],
    formalSubjectMr: 'तक्रार: ATM मधून रोख रक्कम न मिळता खात्यातून पैसे वजा झाल्याबाबत (Cash Not Dispensed).',
    formalLetterBodyMr: 'मी तुळजापूर येथील ATM मधून पैसे काढण्याचा प्रयत्न केला असता मशिनमधून रोख रक्कम बाहेर आली नाही; परंतु माझ्या खात्यातून पैसे वजा झाल्याचा SMS आला. तरी रिझर्व्ह बँकेच्या नियमानुसार ही रक्कम त्वरित माझ्या खात्यात जमा करावी.',
    specialFields: [
      { id: 'atmIdLocation', labelMr: 'ATM चे ठिकाण / नाव / ATM ID', labelEn: 'ATM Location / ATM ID', type: 'text', placeholderMr: 'उदा. SBI ATM तुळजापूर मंदिर रस्ता किंवा बस स्टँड', required: true },
      { id: 'txnDate', labelMr: 'व्यवहाराची तारीख व नेमकी वेळ', labelEn: 'Transaction Date & Time', type: 'text', placeholderMr: 'उदा. 06/11/2026 रोजी दुपारी 02:45 वा.', required: true },
      { id: 'debitedAmount', labelMr: 'कापली गेलेली रक्कम (रुपये)', labelEn: 'Amount Debited (Rs.)', type: 'number', placeholderMr: 'उदा. १००००', required: true },
      { id: 'cardDigits', labelMr: 'वापरलेल्या कार्डाचे शेवटचे ४ अंक', labelEn: 'Card ending digits', type: 'text', placeholderMr: 'उदा. 5421', required: true },
      { id: 'atmSlipAvailable', labelMr: 'ATM ची स्लिप निघाली का?', labelEn: 'ATM Slip Generated?', type: 'select', options: [
        { value: 'yes', labelMr: 'होय, स्लिप आहे (जोडली आहे)', labelEn: 'Yes, slip attached' },
        { value: 'no', labelMr: 'नाही, मशिनमध्ये कागद नव्हता', labelEn: 'No slip' }
      ], required: true }
    ]
  },
  {
    id: 'deposit_not_credited',
    category: 'grievance',
    categoryNameMr: 'तक्रार निवारण सेवा',
    categoryNameEn: 'Grievance Redressal',
    titleMr: 'CDM मशिनमध्ये पैसे अडकले / जमा न झाल्याची तक्रार',
    titleEn: 'Cash Deposit Machine (CDM) Not Credited',
    descriptionMr: 'CDM कॅश डिपॉझिट मशिनमध्ये रोख रक्कम टाकल्यानंतर खात्यात जमा न होणे.',
    iconName: 'DollarSign',
    priority: 'urgent',
    requiredDocsMr: ['CDM स्लिप (किंवा स्लिप नंबर)', 'बँक पासबुक झेरॉक्स'],
    formalSubjectMr: 'तक्रार: कॅश डिपॉझिट मशिन (CDM) मध्ये पैसे भरले परंतु खात्यात जमा न झाल्याबाबत.',
    formalLetterBodyMr: 'मी तुळजापूर शाखेतील CDM मशिनमध्ये रोख रक्कम जमा केली. परंतु तांत्रिक बिघाडामुळे मशिन हँग झाले आणि पैसे जमा न होता अडकले. तरी कृपया CDM मशिनची तपासणी करून माझी रक्कम त्वरित खात्यात जमा करावी.',
    specialFields: [
      { id: 'cdmLocation', labelMr: 'CDM मशिनचे ठिकाण', labelEn: 'CDM Location', type: 'text', placeholderMr: 'उदा. SBI ई-कॉर्नर तुळजापूर शाखा', required: true },
      { id: 'depositTime', labelMr: 'पैसे भरल्याची वेळ व तारीख', labelEn: 'Deposit Date & Time', type: 'text', placeholderMr: 'उदा. आज सायंकाळी ६:१५ वाजता', required: true },
      { id: 'cdmAmount', labelMr: 'अडकलेली एकूण रोख रक्कम', labelEn: 'Total Amount Stuck (Rs.)', type: 'number', placeholderMr: 'उदा. २५०००', required: true },
      { id: 'notesDenomination', labelMr: 'नोटांचा तपशील (उदा. ५०० x ५०)', labelEn: 'Denomination of Notes', type: 'text', placeholderMr: 'उदा. ५०० रुपयांच्या ५० नोटा = २५,०००/-' }
    ]
  },
  {
    id: 'digital_fraud_complaint',
    category: 'grievance',
    categoryNameMr: 'तक्रार निवारण सेवा',
    categoryNameEn: 'Grievance Redressal',
    titleMr: 'डिजिटल व्यवहार तक्रार (UPI / चुकीचे हस्तांतरण)',
    titleEn: 'Failed / Wrong UPI Transaction Redressal',
    descriptionMr: 'UPI वरून पैसे कट झाले पण समोरच्याला मिळाले नाहीत किंवा चुकीच्या खात्यात वर्ग झाले.',
    iconName: 'AlertCircle',
    priority: 'high',
    requiredDocsMr: ['UPI UTR क्रमांक / ट्रान्झॅक्शन आयडी स्क्रीनशॉट', 'बँक स्टेटमेंट'],
    formalSubjectMr: 'तक्रार: UPI व्यवहारात पैसे कट झाले परंतु लाभार्थ्यास न मिळाल्याबाबत (Chargeback Request).',
    formalLetterBodyMr: 'मी खालील नमूद UTR क्रमांकाद्वारे UPI व्यवहार केला होता. माझ्या खात्यातून रक्कम वजा झाली; मात्र समोरच्या व्यक्तीस रक्कम प्राप्त झालेली नाही. तरी तात्काळ चार्ज-बॅक (Chargeback) दाखल करून माझी रक्कम परत मिळवून द्यावी.',
    specialFields: [
      { id: 'upiUtrNo', labelMr: '१२ अंकी UPI Ref / UTR नंबर', labelEn: '12-digit UTR Number', type: 'text', placeholderMr: 'उदा. 431209876543', required: true },
      { id: 'failedAmount', labelMr: 'व्यवहाराची रक्कम (रुपये)', labelEn: 'Transaction Amount (Rs.)', type: 'number', placeholderMr: 'उदा. ४५००', required: true },
      { id: 'beneficiaryUpi', labelMr: 'ज्याला पैसे पाठवले त्याचा UPI आयडी किंवा नंबर', labelEn: 'Beneficiary UPI ID / Mobile', type: 'text', placeholderMr: 'उदा. 9822XXXXXX@ybl', required: true },
      { id: 'disputeReason', labelMr: 'तक्रारीचा प्रकार', labelEn: 'Dispute Type', type: 'select', options: [
        { value: 'debited_not_credited', labelMr: 'माझे पैसे कट झाले पण समोरच्याला मिळाले नाहीत', labelEn: 'Debited but not credited' },
        { value: 'wrong_account', labelMr: 'चुकीचा नंबर टाकल्याने दुसऱ्याच व्यक्तीला गेले', labelEn: 'Wrong transfer' },
        { value: 'double_debit', labelMr: 'एकाच व्यवहाराचे दोनदा पैसे कापले गेले', labelEn: 'Double Debit' }
      ], required: true }
    ]
  }
];

// =========================================================================
// II. ग्रामपंचायत नागरिक ई-सेवा (Gram Panchayat Citizen Services)
// =========================================================================
export const GRAMPANCHAYAT_SERVICES: ServiceDefinition[] = [
  // A. नागरी दाखले व प्रमाणपत्रे (Certificates)
  {
    id: 'gp_birth_certificate',
    sector: 'grampanchayat',
    category: 'gp_certificates',
    categoryNameMr: 'नागरी दाखले व प्रमाणपत्रे',
    categoryNameEn: 'Citizen Certificates',
    titleMr: 'जन्म नोंद दाखला व प्रमाणपत्र',
    titleEn: 'Birth Certificate Application',
    descriptionMr: 'ग्रामपंचायत जन्म नोंदवहीतून अधिकृत जन्म दाखला मिळणेबाबत अर्ज.',
    iconName: 'Baby',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक / ग्रामविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'हॉस्पिटल डिस्चार्ज कार्ड / जन्म अहवाल',
      'आई व वडिलांचे आधार कार्ड झेरॉक्स',
      'माता-पित्यांचे विवाह नोंदणी प्रमाणपत्र',
      'रेशन कार्ड झेरॉक्स'
    ],
    formalSubjectMr: 'ग्रामपंचायत जन्म नोंदवहीतून अधिकृत जन्म दाखला मिळण्याबाबत.',
    formalLetterBodyMr: 'सस्नेह नमस्कार. मी खालील सही करणारा/करणारी अर्जदार, याद्वारे विनंती करतो/करते की माझ्या मुलाचा/मुलीचा जन्म सदर ग्रामपंचायत हद्दीत झालेला असून जन्म नोंदवहीत त्याची रीतसर नोंद झालेली आहे. तरी मला शाळेत प्रवेश व आधार नोंदणीसाठी अधिकृत जन्म दाखला त्वरित देण्यात यावा.',
    specialFields: [
      { id: 'childFullName', labelMr: 'बालकाचे पूर्ण नाव', labelEn: 'Child Full Name', type: 'text', placeholderMr: 'उदा. आरव गणेश पाटील', required: true },
      { id: 'dateOfBirth', labelMr: 'जन्मतारीख', labelEn: 'Date of Birth', type: 'date', required: true },
      { id: 'gender', labelMr: 'लिंग', labelEn: 'Gender', type: 'select', options: [{ value: 'male', labelMr: 'मुलगा (पुरुष)', labelEn: 'Male' }, { value: 'female', labelMr: 'मुलगी (स्त्री)', labelEn: 'Female' }], required: true },
      { id: 'motherName', labelMr: 'आईचे पूर्ण नाव', labelEn: 'Mother Name', type: 'text', placeholderMr: 'उदा. कविता गणेश पाटील', required: true },
      { id: 'placeOfBirth', labelMr: 'जन्माचे ठिकाण (हॉस्पिटल/घर)', labelEn: 'Place of Birth', type: 'text', placeholderMr: 'उदा. प्राथमिक आरोग्य केंद्र / ग्रामीण रुग्णालय तुळजापूर', required: true }
    ]
  },
  {
    id: 'gp_death_certificate',
    sector: 'grampanchayat',
    category: 'gp_certificates',
    categoryNameMr: 'नागरी दाखले व प्रमाणपत्रे',
    categoryNameEn: 'Citizen Certificates',
    titleMr: 'मृत्यू नोंद दाखला व प्रमाणपत्र',
    titleEn: 'Death Certificate Application',
    descriptionMr: 'ग्रामपंचायत मृत्यू नोंदवहीतून अधिकृत मृत्यू प्रमाणपत्र मिळणेबाबत.',
    iconName: 'FileText',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक / ग्रामविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'हॉस्पिटल मृत्यू दाखला किंवा डॉक्टरांचे वैद्यकीय प्रमाणपत्र',
      'मृत व्यक्तीचे मूळ आधार कार्ड झेरॉक्स',
      'स्मशानभूमी पावती / दफन पावती किंवा पोलीस पंचनामा',
      'अर्जदाराचे आधार कार्ड (नातेसंबंध पुरावा)'
    ],
    formalSubjectMr: 'ग्रामपंचायत मृत्यू नोंदवहीतून अधिकृत मृत्यू दाखला मिळण्याबाबत.',
    formalLetterBodyMr: 'मी खालील सही करणारा/करणारी अर्जदार, कळवू इच्छितो की मयत व्यक्तीचे सदर ग्रामपंचायत हद्दीत निधन झालेले असून त्यांच्या मृत्यूची रीतसर नोंद ग्रामपंचायत दप्तरी आहे. तरी वारस नोंद, बँक खाते क्लेम व विमा कामासाठी मयताचा अधिकृत मृत्यू दाखला देण्यात यावा.',
    specialFields: [
      { id: 'deceasedName', labelMr: 'मयत व्यक्तीचे पूर्ण नाव', labelEn: 'Deceased Person Name', type: 'text', placeholderMr: 'उदा. लिंबाजी तुकाराम मोरे', required: true },
      { id: 'dateOfDeath', labelMr: 'मृत्यूची तारीख', labelEn: 'Date of Death', type: 'date', required: true },
      { id: 'placeOfDeath', labelMr: 'मृत्यूचे ठिकाण (घर/हॉस्पिटल)', labelEn: 'Place of Death', type: 'text', placeholderMr: 'उदा. राहते घर / उपजिल्हा रुग्णालय तुळजापूर', required: true },
      { id: 'applicantRelation', labelMr: 'मयताशी अर्जदाराचे नाते', labelEn: 'Relation with Deceased', type: 'text', placeholderMr: 'उदा. मुलगा / पत्नी / भाऊ', required: true }
    ]
  },
  {
    id: 'gp_marriage_certificate',
    sector: 'grampanchayat',
    category: 'gp_certificates',
    categoryNameMr: 'नागरी दाखले व प्रमाणपत्रे',
    categoryNameEn: 'Citizen Certificates',
    titleMr: 'विवाह नोंदणी प्रमाणपत्र (Marriage Certificate)',
    titleEn: 'Marriage Registration Certificate',
    descriptionMr: 'ग्रामपंचायत विवाह निबंधकांकडे विवाह नोंदणी करून दाखला मिळणेबाबत.',
    iconName: 'Heart',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. विवाह निबंधक तथा ग्रामसेवक महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'वर व वधूचे आधार कार्ड व जन्मतारखेचा पुरावा (शाळा सोडल्याचा दाखला)',
      'लग्नाची पत्रिका किंवा विवाह पावती / प्रतिज्ञापत्र',
      '३ साक्षीदारांचे आधार कार्ड व स्वाक्षरी',
      'वर व वधूचे एकत्रित २ पासपोर्ट फोटो'
    ],
    formalSubjectMr: 'महाराष्ट्र विवाह मंडळांचे विनियमन व विवाह नोंदणी अधिनियमांतर्गत विवाह नोंदणी प्रमाणपत्र मिळण्याबाबत.',
    formalLetterBodyMr: 'आम्ही उभयता वर व वधू याद्वारे जाहीर करतो की आमचा विवाह सदर ग्रामपंचायत हद्दीत विधीपूर्वक संपन्न झाला आहे. तरी आमचा विवाह अधिकृत नोंदवहीत नोंदवून विवाह प्रमाणपत्र देण्यात यावे.',
    specialFields: [
      { id: 'groomName', labelMr: 'वराचे पूर्ण नाव', labelEn: 'Groom Full Name', type: 'text', placeholderMr: 'उदा. सचिन विठ्ठल शिंदे', required: true },
      { id: 'brideName', labelMr: 'वधूचे लग्नापूर्वीचे पूर्ण नाव', labelEn: 'Bride Maiden Name', type: 'text', placeholderMr: 'उदा. रोहिणी मारुती पवार', required: true },
      { id: 'marriageDate', labelMr: 'विवाह संपन्न झाल्याची तारीख', labelEn: 'Date of Marriage', type: 'date', required: true },
      { id: 'marriagePlace', labelMr: 'विवाह स्थळ (मंगल कार्यालय/घर)', labelEn: 'Place of Marriage', type: 'text', placeholderMr: 'उदा. भवानी मंगल कार्यालय तुळजापूर', required: true }
    ]
  },
  {
    id: 'gp_residence_certificate',
    sector: 'grampanchayat',
    category: 'gp_certificates',
    categoryNameMr: 'नागरी दाखले व प्रमाणपत्रे',
    categoryNameEn: 'Citizen Certificates',
    titleMr: 'रहिवासी दाखला (Residence Certificate)',
    titleEn: 'Residence Certificate Application',
    descriptionMr: 'गावात कायमस्वरूपी वास्तव्यास असल्याचा अधिकृत ग्रामपंचायत रहिवासी दाखला.',
    iconName: 'Home',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक / ग्रामविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'अर्जदाराचे आधार कार्ड झेरॉक्स',
      'रेशन कार्ड झेरॉक्स प्रत',
      'मतदान ओळखपत्र किंवा चालू वर्षाची घरफाळा पावती'
    ],
    formalSubjectMr: 'सदर ग्रामपंचायत हद्दीतील मूळ रहिवासी असल्याचा दाखला मिळण्याबाबत.',
    formalLetterBodyMr: 'मी खालील सही करणारा/करणारी अर्जदार, सदर गावाचा/वॉर्डाचा कायमचा मूळ रहिवासी असून अनेक वर्षांपासून येथे वास्तव्यास आहे. मला शासकीय योजनेसाठी/शालेय प्रवेशासाठी ग्रामपंचायत रहिवासी दाखल्याची आवश्यकता असल्याने तो त्वरित देण्यात यावा.',
    specialFields: [
      { id: 'stayYears', labelMr: 'गावात वास्तव्याची वर्षे', labelEn: 'Years of Residence', type: 'text', placeholderMr: 'उदा. जन्मापासून / मागील १५ वर्षांपासून', required: true },
      { id: 'rationCardNo', labelMr: 'रेशन कार्ड क्रमांक', labelEn: 'Ration Card Number', type: 'text', placeholderMr: 'उदा. 2724XXXXXXXX', required: true },
      { id: 'wardGatNo', labelMr: 'वॉर्ड / प्रभाग / गल्ली नाव', labelEn: 'Ward / Street Name', type: 'text', placeholderMr: 'उदा. वॉर्ड क्र. २, भवानी नगर', required: true }
    ]
  },

  // B. नमुना क्र. ८ व कर आकारणी (Property Tax & Assessment)
  {
    id: 'gp_namuna_8_tax',
    sector: 'grampanchayat',
    category: 'gp_tax',
    categoryNameMr: 'नमुना ८ व कर आकारणी',
    categoryNameEn: 'Property Tax & Namuna 8',
    titleMr: 'नमुना क्र. ८ (घरफाळा / कर आकारणी उतारा)',
    titleEn: 'Namuna 8 Property Tax Assessment',
    descriptionMr: 'ग्रामपंचायत मालमत्ता कर आकारणी नोंदवहीतील (नमुना ८) चालू वर्षाचा अधिकृत उतारा.',
    iconName: 'FileSpreadsheet',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'मागील वर्षाची ग्रामपंचायत घरफाळा / पाणीपट्टी पावती',
      'मालमत्ता मालकी हक्क पुरावा (खरेदीखत/वारस नोंद/बक्षीसपत्र)',
      'अर्जदाराचे आधार कार्ड'
    ],
    formalSubjectMr: 'ग्रामपंचायत नमुना क्र. ८ (घरफाळा / मालमत्ता कर आकारणी उतारा) मिळण्याबाबत.',
    formalLetterBodyMr: 'माझे सदर ग्रामपंचायत हद्दीत घर/इमारत/जागा असून मी नियमितपणे ग्रामपंचायत कर भरत आलो आहे. मला राष्ट्रीयीकृत बँकेकडून गृहकर्ज / शासकीय कामासाठी नमुना क्र. ८ चा चालू आर्थिक वर्षाचा अधिकृत उतारा देण्यात यावा ही नम्र विनंती.',
    specialFields: [
      { id: 'propertyNumber', labelMr: 'मिळकत / घर क्रमांक (Property No)', labelEn: 'Property/House Number', type: 'text', placeholderMr: 'उदा. घर क्र. १२४/अ किंवा मिळकत क्र. ५६', required: true },
      { id: 'wardGat', labelMr: 'वॉर्ड / गल्ली / भाग', labelEn: 'Ward / Street', type: 'text', placeholderMr: 'उदा. भवानी पेठ, वॉर्ड क्र. ३', required: true },
      { id: 'taxYear', labelMr: 'कोणत्या वर्षाचा उतारा हवा?', labelEn: 'Assessment Year', type: 'text', placeholderMr: 'उदा. २०२५-२०२६ (चालू वर्ष)', required: true },
      { id: 'ownerName', labelMr: 'मालमत्ता मालकाचे नाव', labelEn: 'Owner Full Name', type: 'text', placeholderMr: 'उदा. दत्तात्रय लिंबाजी मोरे', required: true }
    ]
  },
  {
    id: 'gp_water_connection',
    sector: 'grampanchayat',
    category: 'gp_tax',
    categoryNameMr: 'नमुना ८ व कर आकारणी',
    categoryNameEn: 'Property Tax & Water Supply',
    titleMr: 'नवीन नळ जोडणी / पाणी पुरवठा अर्ज',
    titleEn: 'Drinking Water Connection Application',
    descriptionMr: 'ग्रामपंचायत पाणी पुरवठा योजनेतून घरगुती वापरासाठी नवीन नळ जोडणी मिळणेबाबत.',
    iconName: 'Droplet',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'ग्रामपंचायत नमुना ८ उतारा',
      'चालू घरफाळा व कर भरल्याची पावती (ना-थकबाकी)',
      'आधार कार्ड व पासपोर्ट फोटो'
    ],
    formalSubjectMr: 'घरगुती वापरासाठी नवीन ग्रामपंचायत नळ जोडणी मंजूर करण्याबाबत.',
    formalLetterBodyMr: 'माझे सदर गावात स्वतःचे घर असून मला घरगुती वापरासाठी नियमित पाणी पुरवठा हवा आहे. मी ग्रामपंचायतीचे ठरवून दिलेले अधिकृत नळ कनेक्शन डिपॉझिट व पाणीपट्टी नियमित भरण्यास तयार आहे. तरी नळ जोडणी मंजूर करावी.',
    specialFields: [
      { id: 'houseNumber', labelMr: 'घर क्रमांक', labelEn: 'House Number', type: 'text', placeholderMr: 'उदा. घर क्र. ७८/ब', required: true },
      { id: 'connectionType', labelMr: 'नळ कनेक्शनचा प्रकार', labelEn: 'Connection Type', type: 'select', options: [{ value: 'domestic', labelMr: 'घरगुती वापर (अर्धा इंच - 1/2")', labelEn: 'Domestic (1/2")' }, { value: 'commercial', labelMr: 'व्यावसायिक / हॉटेल वापर', labelEn: 'Commercial' }], required: true }
    ]
  },

  // C. शासकीय कल्याणकारी योजना व शिफारस (Welfare Schemes)
  {
    id: 'gp_bpl_certificate',
    sector: 'grampanchayat',
    category: 'gp_welfare',
    categoryNameMr: 'कल्याणकारी योजना व शिफारस',
    categoryNameEn: 'Welfare Schemes',
    titleMr: 'दारिद्र्य रेषेखालील कुटुंबाचा दाखला (DRD दाखला)',
    titleEn: 'Below Poverty Line (DRD) Certificate',
    descriptionMr: 'सन २००७ च्या दारिद्र्य रेषेखालील (DRD) यादीतील अधिकृत शासकीय प्रमाणपत्र (महाराष्ट्र शासन नमुना).',
    iconName: 'HeartHandshake',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. ग्रामसेवक / ग्रामविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'पिवळे रेशन कार्ड / बी.पी.एल. रेशन कार्ड झेरॉक्स',
      'अर्जदाराचे आधार कार्ड झेरॉक्स',
      'अर्जदाराचे प्रतिज्ञापत्र व स्थानिक चौकशी नोंद'
    ],
    formalSubjectMr: 'सन २००७ मधील दारिद्र्य रेषेखालील (DRD/BPL) यादीतील कुटुंब प्रमाणपत्र मिळण्याबाबत.',
    formalLetterBodyMr: 'मी खालील सही करणारा अर्जदार, नमूद करतो की माझे कुटुंब सदर गावातील मूळ रहिवासी असून सन २००७ च्या दारिद्र्य रेषेखालील (BPL/DRD) अधिकृत यादीत नाव नोंदलेले आहे. मला शासकीय योजनेसाठी/प्रयोजनासाठी अधिकृत दाखला देण्यात यावा.',
    specialFields: [
      { id: 'applicantNameEn', labelMr: 'अर्जदाराचे नाव (इंग्रजीत कॅपिटल - दाखल्यावर छापण्यासाठी)', labelEn: 'Applicant Name in English (Capital)', type: 'text', placeholderMr: 'उदा. TUKARAM MATHURAM JADHAV', required: true },
      { id: 'villageName', labelMr: 'गाव / ग्रामपंचायत नाव (Village Name)', labelEn: 'Village Name', type: 'text', placeholderMr: 'उदा. RAIKHEL', required: true },
      { id: 'talukaName', labelMr: 'तालुका (Taluka Name)', labelEn: 'Taluka Name', type: 'text', placeholderMr: 'उदा. TULJAPUR', required: true },
      { id: 'districtName', labelMr: 'जिल्हा (District Name)', labelEn: 'District Name', type: 'text', placeholderMr: 'उदा. OSMANABAD', required: true },
      { id: 'bplYear', labelMr: 'दारिद्र्य रेषा सर्व्हे वर्ष (BPL Survey Year)', labelEn: 'BPL Year', type: 'text', placeholderMr: 'उदा. 2007', required: true },
      { id: 'bplListNo', labelMr: 'यादीतील अनुक्रमांक (BPL List No)', labelEn: 'BPL List No', type: 'text', placeholderMr: 'उदा. 12', required: true },
      { id: 'bplDispatchNo', labelMr: 'जावक क्रमांक (Dispatch No)', labelEn: 'Dispatch No', type: 'text', placeholderMr: 'उदा. MH-BPL/2026/00024', required: true },
      { id: 'verificationToken', labelMr: 'ऑनलाइन पडताळणी टोकन क्रमांक (Verification Token)', labelEn: 'Verification Token No', type: 'text', placeholderMr: 'उदा. 22726610XSm747', required: false },
      { id: 'purpose', labelMr: 'दाखल्याचा उद्देश / कारण', labelEn: 'Purpose', type: 'text', placeholderMr: 'उदा. शासकीय योजना / प्रतिज्ञापत्र व स्थानिक चौकशीनुसार', required: true }
    ]
  },
  {
    id: 'gp_toilet_subsidy',
    sector: 'grampanchayat',
    category: 'gp_welfare',
    categoryNameMr: 'कल्याणकारी योजना व शिफारस',
    categoryNameEn: 'Welfare Schemes',
    titleMr: 'शौचालय बांधकाम अनुदान अर्ज (रु. १२,०००/-)',
    titleEn: 'Individual Latrine Subsidy (SBM)',
    descriptionMr: 'स्वच्छ भारत अभियान अंतर्गत वैयक्तिक शौचालय बांधकामासाठी शासकीय अनुदान मिळणेबाबत.',
    iconName: 'Shield',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक / गटविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'आधार कार्ड व बँक पासबुक पहिल्या पानाची झेरॉक्स (DBT खात्यासाठी)',
      'नमुना ८ मालमत्ता उतारा / जागेचा पुरावा',
      'शौचालय बांधकामाचा फोटो (स्वतः उभे असलेला)'
    ],
    formalSubjectMr: 'स्वच्छ भारत अभियान अंतर्गत वैयक्तिक शौचालय बांधकाम अनुदान (रु. १२,०००/-) मिळण्याबाबत.',
    formalLetterBodyMr: 'मी सदर गावाचा रहिवासी असून माझ्या राहत्या घरामध्ये शौचालय उपलब्ध नव्हते. शासनाच्या स्वच्छ भारत मिशन अंतर्गत मी माझ्या स्वतःच्या जागेत शौचालयाचे बांधकाम पूर्ण केले आहे. तरी शासकीय नियमानुसार देय असलेले रु. १२,०००/- अनुदान माझ्या आधार लिंक बँक खात्यात जमा करावे.',
    specialFields: [
      { id: 'bankAccountNo', labelMr: 'अनुदान जमा होणारा बँक खाते क्र.', labelEn: 'Bank Account Number', type: 'text', placeholderMr: 'उदा. 32104598712 (SBI तुळजापूर)', required: true },
      { id: 'toiletStatus', labelMr: 'शौचालय बांधकाम स्थिती', labelEn: 'Construction Status', type: 'select', options: [{ value: 'completed', labelMr: 'बांधकाम पूर्ण झाले आहे (फोटो जोडला)', labelEn: 'Completed' }, { value: 'under_construction', labelMr: 'पाया/भिंती पूर्ण झाल्या आहेत', labelEn: 'Under Construction' }], required: true }
    ]
  },

  // D. बांधकाम परवानगी व नाहरकत NOC (Permissions)
  {
    id: 'gp_construction_noc',
    sector: 'grampanchayat',
    category: 'gp_permissions',
    categoryNameMr: 'परवानगी व नाहरकत (NOC)',
    categoryNameEn: 'Permissions & NOC',
    titleMr: 'घर/दुकान बांधकाम परवानगी व नाहरकत (NOC)',
    titleEn: 'Gram Panchayat Construction Permission / NOC',
    descriptionMr: 'गावाच्या गावठाण हद्दीत नवीन बांधकाम किंवा दुरुस्तीसाठी ग्रामपंचायत परवानगी.',
    iconName: 'FileCheck',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'जागेचा ७/१२ उतारा किंवा ग्रामपंचायत नमुना ८ उतारा',
      'जागेचा नकाशा (Blue Print) व रेखांकन',
      'शेजारील मिळकतधारकांची संमती / हरकत नाही पत्र'
    ],
    formalSubjectMr: 'ग्रामपंचायत गावठाण हद्दीत नवीन इमारत/घर बांधकामास परवानगी व नाहरकत प्रमाणपत्र मिळण्याबाबत.',
    formalLetterBodyMr: 'माझी सदर ग्रामपंचायत हद्दीत स्वतःच्या मालकीची जागा असून त्यावर मला राहते घर/दुकान बांधायचे आहे. बांधकामासाठी आवश्यक असलेला नकाशा सोबत जोडला आहे. ग्रामपंचायतीचे सर्व बांधकाम नियम पाळण्यास मी बांधील असून तरी मला बांधकाम परवानगी देण्यात यावी.',
    specialFields: [
      { id: 'plotNumber', labelMr: 'प्लॉट क्र. / मिळकत क्र. / गट क्र.', labelEn: 'Plot/Survey Number', type: 'text', placeholderMr: 'उदा. प्लॉट क्र. १२, मिळकत क्र. ८९', required: true },
      { id: 'constructionArea', labelMr: 'बांधकाम क्षेत्रफळ (चौ. फूट)', labelEn: 'Built-up Area (Sq.Ft)', type: 'text', placeholderMr: 'उदा. ६५० चौरस फूट', required: true },
      { id: 'floors', labelMr: 'मजले', labelEn: 'Floors', type: 'select', options: [{ value: 'ground', labelMr: 'तळमजला फक्त (G)', labelEn: 'Ground Floor' }, { value: 'g_plus_1', labelMr: 'तळमजला + १ ला मजला (G+1)', labelEn: 'G+1' }], required: true }
    ]
  },

  // E. ग्रामपंचायत तक्रार निवारण (Grievance)
  {
    id: 'gp_public_grievance',
    sector: 'grampanchayat',
    category: 'gp_grievance',
    categoryNameMr: 'ग्रामपंचायत तक्रार निवारण',
    categoryNameEn: 'GP Grievance Redressal',
    titleMr: 'ग्रामपंचायत नागरी सुविधा तक्रार निवारण अर्ज',
    titleEn: 'Village Civic Amenity Grievance',
    descriptionMr: 'गावातील रस्ता, गटार, दिवाबत्ती, पाणी पुरवठा किंवा स्वच्छतेविषयी तक्रार.',
    iconName: 'AlertOctagon',
    priority: 'high',
    departmentMr: 'ग्रामपंचायत कार्यालय',
    authorityRecipientMr: 'मा. सरपंच / ग्रामसेवक / ग्रामविकास अधिकारी महोदय, ग्रामपंचायत कार्यालय',
    requiredDocsMr: [
      'तक्रार अर्जदार आधार कार्ड',
      'समस्येचे छायाचित्र (फोटो - असल्यास)'
    ],
    formalSubjectMr: 'गावातील मूलभूत नागरी सुविधा (रस्ता / स्वच्छता / पाणी / दिवाबत्ती) तात्काळ सुरळीत करण्याबाबत.',
    formalLetterBodyMr: 'सदर ग्रामपंचायत हद्दीतील खालील नमूद वॉर्डात मूलभूत नागरी समस्येमुळे नागरिकांना त्रास सहन करावा लागत आहे. तरी ग्रामपंचायतीने तात्काळ दखल घेऊन सदर समस्येचे निवारण करावे ही विनंती.',
    specialFields: [
      { id: 'grievanceCategory', labelMr: 'तक्रारीचा मुख्य विषय', labelEn: 'Grievance Topic', type: 'select', options: [
        { value: 'drinking_water', labelMr: 'पिण्याच्या पाण्याचा तुटवडा / दूषित पाणी', labelEn: 'Drinking Water Issue' },
        { value: 'drainage_cleanliness', labelMr: 'गटारे तुंबणे / कचरा व अस्वच्छता', labelEn: 'Drainage / Cleanliness' },
        { value: 'street_lights', labelMr: 'रस्त्यावरील दिवे (स्ट्रीट लाईट) बंद असणे', labelEn: 'Street Light Fault' },
        { value: 'road_repair', labelMr: 'रस्त्याची दुरवस्था / खड्डे', labelEn: 'Road Repair' },
        { value: 'other', labelMr: 'इतर नागरी समस्या', labelEn: 'Other Amenity' }
      ], required: true },
      { id: 'exactLocation', labelMr: 'तक्रारीचे तंतोतंत ठिकाण / वॉर्ड क्र.', labelEn: 'Exact Location / Ward', type: 'text', placeholderMr: 'उदा. वॉर्ड क्र. १, मारुती मंदिराशेजारील रस्ता', required: true }
    ]
  }
];

// Combine all services into one master array
export const ALL_SERVICES: ServiceDefinition[] = [
  ...BANKING_SERVICES.map(s => ({ ...s, sector: s.sector || ('bank' as const) })),
  ...GRAMPANCHAYAT_SERVICES
];

export const CATEGORIES_META = [
  { id: 'all', titleMr: 'सर्व बँकिंग सेवा', titleEn: 'All Bank Services', icon: 'Layers' },
  { id: 'account', titleMr: 'खातेविषयक सेवा', titleEn: 'Account Services', icon: 'UserCheck', count: 11 },
  { id: 'card_cheque', titleMr: 'कार्ड व चेक सेवा', titleEn: 'Card & Cheque Services', icon: 'CreditCard', count: 10 },
  { id: 'digital', titleMr: 'डिजिटल बँकिंग सेवा', titleEn: 'Digital Banking', icon: 'Smartphone', count: 5 },
  { id: 'grievance', titleMr: 'तक्रार निवारण सेवा', titleEn: 'Grievance Redressal', icon: 'AlertOctagon', count: 3 }
];

export const GP_CATEGORIES_META = [
  { id: 'all', titleMr: 'सर्व ग्रामपंचायत सेवा', titleEn: 'All GP Services', icon: 'Layers' },
  { id: 'gp_certificates', titleMr: 'नागरी दाखले व प्रमाणपत्रे', titleEn: 'Certificates', icon: 'FileText', count: 4 },
  { id: 'gp_tax', titleMr: 'नमुना ८ व कर आकारणी', titleEn: 'Property Tax & Namuna 8', icon: 'FileSpreadsheet', count: 2 },
  { id: 'gp_welfare', titleMr: 'कल्याणकारी योजना व शिफारस', titleEn: 'Welfare Schemes', icon: 'HeartHandshake', count: 2 },
  { id: 'gp_permissions', titleMr: 'बांधकाम परवानगी व NOC', titleEn: 'Permissions & NOC', icon: 'FileCheck', count: 1 },
  { id: 'gp_grievance', titleMr: 'ग्रामपंचायत तक्रार निवारण', titleEn: 'GP Grievance', icon: 'AlertOctagon', count: 1 }
];

