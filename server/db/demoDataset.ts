import crypto from 'crypto';

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`college_salt_v2_${password.trim()}`).digest('hex');
}

export interface DemoDataset {
  departments: Array<{
    id: string;
    code: string;
    name: string;
    hodFacultyId: string | null;
    established: number;
    location: string;
    isActive: boolean;
  }>;
  classes: Array<{
    id: string;
    name: string;
    departmentId: string;
    semester: number;
    year: number;
    yearLabel: string;
    section: string;
    academicYear: string;
    isActive: boolean;
  }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    departmentId: string;
    semester: number;
    credits: number;
    isActive: boolean;
  }>;
  users: Array<{
    id: string;
    username: string;
    name: string;
    email: string;
    role: 'ADMIN' | 'FACULTY' | 'STUDENT';
    facultyPosition?: 'PRINCIPAL' | 'HOD' | 'TEACHER' | null;
    departmentId?: string | null;
    facultyId?: string | null;
    studentId?: string | null;
    isActive: boolean;
    passwordHash: string;
    additionalPasswordHashes?: string[];
  }>;
  faculty: Array<{
    id: string;
    userId: string;
    employeeId: string;
    name: string;
    email: string;
    phone: string;
    departmentId: string | null;
    position: 'PRINCIPAL' | 'HOD' | 'TEACHER';
    qualification: string;
    designation: string;
    joiningDate: string;
    subjectId: string | null;
    subjectName: string;
    subjectCode: string;
    isActive: boolean;
  }>;
  hodUpdates: Array<{
    departmentId: string;
    hodFacultyId: string;
  }>;
  classTeacherAssignments: Array<{
    id: string;
    facultyId: string;
    departmentId: string;
    academicYear: number;
    academicSession: string;
    isActive: boolean;
  }>;
  facultyAssignments: Array<{
    id: string;
    facultyId: string;
    departmentId: string;
    classId: string;
    subjectId: string;
    isActive: boolean;
  }>;
  students: Array<{
    id: string;
    userId: string;
    registerNumber: string;
    name: string;
    email: string;
    phone: string;
    departmentId: string;
    classId: string;
    semester: number;
    enrollmentYear: number;
    dateOfBirth: string;
    bloodGroup: string;
    isActive: boolean;
  }>;
  exams: Array<{
    id: string;
    name: string;
    subjectId: string;
    classId: string;
    departmentId: string;
    maximumMark: number;
    examDate: string;
    createdByFacultyId: string;
    isPublished: boolean;
  }>;
  marks: Array<{
    id: string;
    studentId: string;
    examId: string;
    markObtained: number;
    enteredByFacultyId: string;
  }>;
  attendanceSessions: Array<{
    id: string;
    facultyId: string;
    departmentId: string;
    classId: string;
    academicYear: number;
    subjectId: string;
    attendanceDate: string;
    attendanceTime: string;
    timeSlot: string;
    totalStudents: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    excusedCount: number;
    createdBy: string;
  }>;
  attendanceRecords: Array<{
    id: string;
    attendanceSessionId: string;
    studentId: string;
    status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
    markedAt: Date;
    remarks?: string | null;
  }>;
  facultyAttendance: Array<{
    id: string;
    facultyId: string;
    date: string;
    status: 'PRESENT' | 'ABSENT' | 'LEAVE';
    remarks?: string | null;
  }>;
  leaveApplications: Array<{
    id: string;
    facultyId: string;
    departmentId: string;
    startDate: string;
    endDate: string;
    reason: string;
    leaveType: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewedByFacultyId?: string | null;
    reviewRemarks?: string | null;
  }>;
  notifications: Array<{
    id: string;
    recipientUserId: string;
    recipientFacultyId: string;
    type: string;
    title: string;
    message: string;
    attendanceSessionId?: string | null;
    isRead: boolean;
  }>;
}

// 60 Fictional First & Last Names for deterministic name generation
const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Alex', 'Amanda', 'Amir', 'Ananya', 'Andrew', 'Anika',
  'Anthony', 'Arjun', 'Benjamin', 'Bhavna', 'Brian', 'Carlos', 'Catherine',
  'Charles', 'Daniel', 'Deepak', 'Dev', 'Diya', 'Edward', 'Elena',
  'Eric', 'Ethan', 'Fatima', 'Gabriel', 'George', 'Hannah', 'Harish',
  'Ibrahim', 'Ishaan', 'Jacob', 'James', 'Jasmine', 'Jessica', 'Joshua',
  'Kavita', 'Kevin', 'Kiran', 'Kyle', 'Lakshmi', 'Lucas', 'Madhav',
  'Manish', 'Marcus', 'Maya', 'Meera', 'Michael', 'Mohamed', 'Nadia',
  'Nathan', 'Neha', 'Nikhil', 'Noah', 'Olivia', 'Patrick', 'Pooja',
  'Pranav', 'Priya', 'Rahul', 'Rajesh', 'Ravi', 'Rhea', 'Rohan'
];

const LAST_NAMES = [
  'Agarwal', 'Anderson', 'Banerjee', 'Bose', 'Brown', 'Chandra', 'Chatterjee',
  'Chopra', 'Das', 'Davis', 'Deshmukh', 'Dhawan', 'Garcia', 'Ghosh',
  'Gupta', 'Iyer', 'Jain', 'Johnson', 'Kapoor', 'Khan', 'Kulkarni',
  'Kumar', 'Mehta', 'Miller', 'Mishra', 'Mukherjee', 'Nair', 'Patel',
  'Pillai', 'Prasad', 'Rao', 'Reddy', 'Roy', 'Sen', 'Sharma',
  'Singh', 'Smith', 'Srinivasan', 'Taylor', 'Thomas', 'Varma', 'Verma',
  'Williams', 'Wilson', 'Yadav'
];

export function buildDemoCollegeDataset(): DemoDataset {
  // 1. Departments (Exactly 10)
  const deptDefs = [
    { code: 'CSE', name: 'Computer Science Engineering', established: 2004, location: 'Block A, Computing Complex' },
    { code: 'ECE', name: 'Electronics & Communication Engineering', established: 2006, location: 'Block B, Technology Wing' },
    { code: 'EEE', name: 'Electrical & Electronics Engineering', established: 2008, location: 'Block C, Power Systems Wing' },
    { code: 'ME', name: 'Mechanical Engineering', established: 2008, location: 'Block D, Workshop Complex' },
    { code: 'CE', name: 'Civil Engineering', established: 2010, location: 'Block E, Infrastructure Wing' },
    { code: 'IT', name: 'Information Technology', established: 2011, location: 'Block A, 3rd Floor' },
    { code: 'AIDS', name: 'Artificial Intelligence & Data Science', established: 2020, location: 'Block F, AI Research Center' },
    { code: 'CSY', name: 'Cyber Security', established: 2021, location: 'Block F, Cyber Security Hub' },
    { code: 'RA', name: 'Robotics & Automation', established: 2022, location: 'Block D, Robotics Lab' },
    { code: 'HBS', name: 'Humanities & Basic Sciences', established: 2000, location: 'Block G, Science Complex' },
  ];

  const departments = deptDefs.map((d) => ({
    id: `dept-${d.code.toLowerCase()}`,
    code: d.code,
    name: d.name,
    hodFacultyId: null as string | null,
    established: d.established,
    location: d.location,
    isActive: true,
  }));

  // 2. Classes (10 Departments x 4 Years = 40 classes, Section A, academicYear '2026-2027')
  const classes: DemoDataset['classes'] = [];
  const yearSemMap = [
    { year: 1, label: '1st Year', sem: 1 },
    { year: 2, label: '2nd Year', sem: 3 },
    { year: 3, label: '3rd Year', sem: 5 },
    { year: 4, label: '4th Year', sem: 7 },
  ];

  for (const dept of departments) {
    for (const y of yearSemMap) {
      classes.push({
        id: `cls-${dept.code.toLowerCase()}-y${y.year}`,
        name: `${dept.code} — ${y.label} — A`,
        departmentId: dept.id,
        semester: y.sem,
        year: y.year,
        yearLabel: y.label,
        section: 'A',
        academicYear: '2026-2027',
        isActive: true,
      });
    }
  }

  // 3. Subjects (6 distinct subjects per department = 60 subjects total)
  const subjectTemplates: Record<string, Array<{ code: string; name: string; sem: number; credits: number }>> = {
    CSE: [
      { code: 'CSE-101', name: 'Programming Fundamentals', sem: 1, credits: 4 },
      { code: 'CSE-102', name: 'Discrete Mathematics', sem: 1, credits: 4 },
      { code: 'CSE-201', name: 'Data Structures & Algorithms', sem: 3, credits: 4 },
      { code: 'CSE-202', name: 'Database Management Systems', sem: 3, credits: 4 },
      { code: 'CSE-301', name: 'Operating Systems', sem: 5, credits: 4 },
      { code: 'CSE-401', name: 'Computer Networks', sem: 7, credits: 4 },
    ],
    ECE: [
      { code: 'ECE-101', name: 'Basic Electronics Engineering', sem: 1, credits: 4 },
      { code: 'ECE-102', name: 'Circuit Theory & Networks', sem: 1, credits: 4 },
      { code: 'ECE-201', name: 'Digital Signal Processing', sem: 3, credits: 4 },
      { code: 'ECE-202', name: 'Microprocessors & Embedded Systems', sem: 3, credits: 4 },
      { code: 'ECE-301', name: 'VLSI Design & Architecture', sem: 5, credits: 4 },
      { code: 'ECE-401', name: 'Wireless & Mobile Communication', sem: 7, credits: 4 },
    ],
    EEE: [
      { code: 'EEE-101', name: 'Electric Circuit Analysis', sem: 1, credits: 4 },
      { code: 'EEE-102', name: 'Electromagnetic Field Theory', sem: 1, credits: 4 },
      { code: 'EEE-201', name: 'Electrical Machines & Transformers', sem: 3, credits: 4 },
      { code: 'EEE-202', name: 'Power Electronics & Drives', sem: 3, credits: 4 },
      { code: 'EEE-301', name: 'Linear Control Systems', sem: 5, credits: 4 },
      { code: 'EEE-401', name: 'Renewable Energy & Smart Grids', sem: 7, credits: 4 },
    ],
    ME: [
      { code: 'ME-101', name: 'Engineering Mechanics', sem: 1, credits: 4 },
      { code: 'ME-102', name: 'Engineering Graphics & CAD Modeling', sem: 1, credits: 4 },
      { code: 'ME-201', name: 'Applied Thermodynamics', sem: 3, credits: 4 },
      { code: 'ME-202', name: 'Fluid Mechanics & Hydraulic Machinery', sem: 3, credits: 4 },
      { code: 'ME-301', name: 'Manufacturing Processes & Metallurgy', sem: 5, credits: 4 },
      { code: 'ME-401', name: 'Heat Transfer & Refrigeration Systems', sem: 7, credits: 4 },
    ],
    CE: [
      { code: 'CE-101', name: 'Surveying & Advanced Geomatics', sem: 1, credits: 4 },
      { code: 'CE-102', name: 'Building Materials & Construction Practices', sem: 1, credits: 4 },
      { code: 'CE-201', name: 'Structural Analysis & Design', sem: 3, credits: 4 },
      { code: 'CE-202', name: 'Geotechnical Engineering & Foundations', sem: 3, credits: 4 },
      { code: 'CE-301', name: 'Environmental Engineering & Water Supply', sem: 5, credits: 4 },
      { code: 'CE-401', name: 'Transportation & Highway Engineering', sem: 7, credits: 4 },
    ],
    IT: [
      { code: 'IT-101', name: 'Introduction to Information Systems', sem: 1, credits: 4 },
      { code: 'IT-102', name: 'Modern Web Application Technologies', sem: 1, credits: 4 },
      { code: 'IT-201', name: 'Object Oriented Programming with Java', sem: 3, credits: 4 },
      { code: 'IT-202', name: 'Computer Organization & Architecture', sem: 3, credits: 4 },
      { code: 'IT-301', name: 'Software Engineering & Agile Methodologies', sem: 5, credits: 4 },
      { code: 'IT-401', name: 'Cloud Computing & Enterprise DevOps', sem: 7, credits: 4 },
    ],
    AIDS: [
      { code: 'AIDS-101', name: 'Python Programming for Artificial Intelligence', sem: 1, credits: 4 },
      { code: 'AIDS-102', name: 'Linear Algebra & Statistics for Data Science', sem: 1, credits: 4 },
      { code: 'AIDS-201', name: 'Machine Learning Algorithms & Foundations', sem: 3, credits: 4 },
      { code: 'AIDS-202', name: 'Big Data Engineering & Data Warehousing', sem: 3, credits: 4 },
      { code: 'AIDS-301', name: 'Deep Learning & Neural Networks', sem: 5, credits: 4 },
      { code: 'AIDS-401', name: 'Natural Language Processing & Speech', sem: 7, credits: 4 },
    ],
    CSY: [
      { code: 'CSY-101', name: 'Foundations of Cyber Security & Ethics', sem: 1, credits: 4 },
      { code: 'CSY-102', name: 'Computer Network Security & Protocols', sem: 1, credits: 4 },
      { code: 'CSY-201', name: 'Applied Cryptography & Secure Hashing', sem: 3, credits: 4 },
      { code: 'CSY-202', name: 'Ethical Hacking & Vulnerability Analysis', sem: 3, credits: 4 },
      { code: 'CSY-301', name: 'Digital Forensics & Malware Analysis', sem: 5, credits: 4 },
      { code: 'CSY-401', name: 'Cloud Infrastructure Security & Governance', sem: 7, credits: 4 },
    ],
    RA: [
      { code: 'RA-101', name: 'Introduction to Robotics & Mechatronics', sem: 1, credits: 4 },
      { code: 'RA-102', name: 'Sensors, Actuators & Signal Conditioning', sem: 1, credits: 4 },
      { code: 'RA-201', name: 'Robot Kinematics & Dynamic Modeling', sem: 3, credits: 4 },
      { code: 'RA-202', name: 'Industrial Automation & PLC Programming', sem: 3, credits: 4 },
      { code: 'RA-301', name: 'Computer Vision & Robot Perception', sem: 5, credits: 4 },
      { code: 'RA-401', name: 'Autonomous Mobile Robots & Path Planning', sem: 7, credits: 4 },
    ],
    HBS: [
      { code: 'HBS-101', name: 'Engineering Mathematics & Calculus', sem: 1, credits: 4 },
      { code: 'HBS-102', name: 'Applied Engineering Physics & Optics', sem: 1, credits: 4 },
      { code: 'HBS-201', name: 'Engineering Chemistry & Materials Science', sem: 3, credits: 4 },
      { code: 'HBS-202', name: 'Professional Ethics & Human Values', sem: 3, credits: 4 },
      { code: 'HBS-301', name: 'Technical English & Professional Communication', sem: 5, credits: 4 },
      { code: 'HBS-401', name: 'Environmental Studies & Sustainability', sem: 7, credits: 4 },
    ],
  };

  const subjects: DemoDataset['subjects'] = [];
  for (const dept of departments) {
    const list = subjectTemplates[dept.code] || [];
    for (const s of list) {
      subjects.push({
        id: `sub-${s.code.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
        code: s.code,
        name: s.name,
        departmentId: dept.id,
        semester: s.sem,
        credits: s.credits,
        isActive: true,
      });
    }
  }

  // 4. Users & Faculty
  const users: DemoDataset['users'] = [];
  const faculty: DemoDataset['faculty'] = [];
  const hodUpdates: DemoDataset['hodUpdates'] = [];
  const classTeacherAssignments: DemoDataset['classTeacherAssignments'] = [];
  const facultyAssignments: DemoDataset['facultyAssignments'] = [];

  // 4a. Principal
  const principalUserId = 'u-principal';
  const principalFacultyId = 'fac-principal';
  users.push({
    id: principalUserId,
    username: 'principal',
    name: 'Dr. Robert Sterling',
    email: 'principal@college.edu',
    role: 'ADMIN',
    facultyPosition: 'PRINCIPAL',
    departmentId: null,
    facultyId: principalFacultyId,
    studentId: null,
    isActive: true,
    passwordHash: hashPassword('College@123'),
    additionalPasswordHashes: ['Admin@123', 'Principal@123', 'College@123'].map(hashPassword),
  });

  faculty.push({
    id: principalFacultyId,
    userId: principalUserId,
    employeeId: 'EMP-0001',
    name: 'Dr. Robert Sterling',
    email: 'principal@college.edu',
    phone: '+1 555-010-0001',
    departmentId: null,
    position: 'PRINCIPAL',
    qualification: 'Ph.D. in Computer Science & Engineering',
    designation: 'Principal & Professor',
    joiningDate: '2015-08-01',
    subjectId: null,
    subjectName: '',
    subjectCode: '',
    isActive: true,
  });

  // 4b. Department Faculty (6 per department = 60 faculty total)
  let nameIndex = 0;
  for (const dept of departments) {
    const deptSubjects = subjects.filter((s) => s.departmentId === dept.id);
    const deptClasses = classes.filter((c) => c.departmentId === dept.id);

    for (let f = 1; f <= 6; f++) {
      const isHod = f === 1;
      const firstName = FIRST_NAMES[nameIndex % FIRST_NAMES.length];
      const lastName = LAST_NAMES[nameIndex % LAST_NAMES.length];
      nameIndex++;

      const title = isHod || f <= 2 ? 'Dr.' : 'Prof.';
      const fullName = `${title} ${firstName} ${lastName}`;
      const employeeId = `EMP-${dept.code}-${String(f).padStart(2, '0')}`;
      const username = isHod ? `hod_${dept.code.toLowerCase()}` : `fac_${dept.code.toLowerCase()}_${f}`;
      const email = isHod
        ? `hod.${dept.code.toLowerCase()}@college.edu`
        : `fac.${dept.code.toLowerCase()}.${f}@college.edu`;

      const sub = deptSubjects[f - 1] || deptSubjects[0];
      const facUserId = `u-fac-${dept.code.toLowerCase()}-${f}`;
      const facId = `fac-${dept.code.toLowerCase()}-${f}`;

      // User account
      users.push({
        id: facUserId,
        username,
        name: fullName,
        email,
        role: 'FACULTY',
        facultyPosition: isHod ? 'HOD' : 'TEACHER',
        departmentId: dept.id,
        facultyId: facId,
        studentId: null,
        isActive: true,
        passwordHash: hashPassword('College@123'),
        additionalPasswordHashes: [isHod ? 'Hod@123' : 'Teacher@123', 'College@123'].map(hashPassword),
      });

      // Faculty profile
      faculty.push({
        id: facId,
        userId: facUserId,
        employeeId,
        name: fullName,
        email,
        phone: `+1 555-0${dept.code.length}${f}-${String(1000 + nameIndex).slice(1)}`,
        departmentId: dept.id,
        position: isHod ? 'HOD' : 'TEACHER',
        qualification: isHod || f <= 3 ? 'Ph.D.' : 'M.Tech',
        designation: isHod
          ? 'Professor & Head of Department'
          : f <= 3
          ? 'Associate Professor'
          : 'Assistant Professor',
        joiningDate: `201${4 + f}-07-15`,
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code,
        isActive: true,
      });

      // Record HOD assignment
      if (isHod) {
        hodUpdates.push({
          departmentId: dept.id,
          hodFacultyId: facId,
        });
      }

      // Map Faculty Assignments (Teaching load & marks authority)
      // Subject 1 (Sem 1) -> Y1 Class, Subject 2 (Sem 1) -> Y1 Class
      // Subject 3 (Sem 3) -> Y2 Class, Subject 4 (Sem 3) -> Y2 Class
      // Subject 5 (Sem 5) -> Y3 Class, Subject 6 (Sem 7) -> Y4 Class
      let targetClass = deptClasses[0]; // default Y1
      if (sub.semester === 3) targetClass = deptClasses[1]; // Y2
      else if (sub.semester === 5) targetClass = deptClasses[2]; // Y3
      else if (sub.semester >= 7) targetClass = deptClasses[3]; // Y4

      facultyAssignments.push({
        id: `fa-${dept.code.toLowerCase()}-${f}-${targetClass.id}`,
        facultyId: facId,
        departmentId: dept.id,
        classId: targetClass.id,
        subjectId: sub.id,
        isActive: true,
      });
    }

    // 4c. Class Teacher Assignments (4 per department = 40 total)
    // Year 1: Faculty 2
    // Year 2: Faculty 3
    // Year 3: Faculty 4
    // Year 4: Faculty 5
    for (let y = 1; y <= 4; y++) {
      const assignedFac = faculty.find(
        (fac) => fac.departmentId === dept.id && fac.position === 'TEACHER' && fac.id.endsWith(`-${y + 1}`)
      ) || faculty.find((fac) => fac.departmentId === dept.id);

      classTeacherAssignments.push({
        id: `cta-${dept.code.toLowerCase()}-y${y}`,
        facultyId: assignedFac!.id,
        departmentId: dept.id,
        academicYear: y,
        academicSession: '2026-2027',
        isActive: true,
      });
    }
  }

  // 5. Students & Student User Accounts (Exactly 4,000 students)
  // 10 Departments x 4 Years x 100 Students per Year = 4,000 Students
  const students: DemoDataset['students'] = [];
  const bloodGroups = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-'];

  for (const dept of departments) {
    for (let y = 1; y <= 4; y++) {
      const classId = `cls-${dept.code.toLowerCase()}-y${y}`;
      const semester = y === 1 ? 1 : y === 2 ? 3 : y === 3 ? 5 : 7;
      const enrollmentYear = 2027 - y; // Y1: 2026, Y2: 2025, Y3: 2024, Y4: 2023

      for (let s = 1; s <= 100; s++) {
        const studentIndex = (y - 1) * 100 + s;
        const regNumber = `${dept.code}-${y}-${String(s).padStart(4, '0')}`;
        const studentId = `stu-${dept.code.toLowerCase()}-${y}-${String(s).padStart(4, '0')}`;
        const studentUserId = `u-stu-${dept.code.toLowerCase()}-${y}-${String(s).padStart(4, '0')}`;
        const username = `${dept.code.toLowerCase()}_${y}_${String(s).padStart(4, '0')}`;
        const email = `${dept.code.toLowerCase()}.${y}.${String(s).padStart(4, '0')}@student.college.edu`;

        const firstName = FIRST_NAMES[(nameIndex + s) % FIRST_NAMES.length];
        const lastName = LAST_NAMES[(nameIndex + s * 3) % LAST_NAMES.length];
        const studentName = `${firstName} ${lastName}`;

        // Student User
        users.push({
          id: studentUserId,
          username,
          name: studentName,
          email,
          role: 'STUDENT',
          facultyPosition: null,
          departmentId: dept.id,
          facultyId: null,
          studentId,
          isActive: true,
          passwordHash: hashPassword('College@123'),
          additionalPasswordHashes: ['Student@123', 'College@123'].map(hashPassword),
        });

        // Student Profile
        students.push({
          id: studentId,
          userId: studentUserId,
          registerNumber: regNumber,
          name: studentName,
          email,
          phone: `+1 555-${String(dept.code.length * 100 + y).padStart(3, '0')}-${String(s).padStart(4, '0')}`,
          departmentId: dept.id,
          classId,
          semester,
          enrollmentYear,
          dateOfBirth: `${2008 - y}-${String((s % 12) + 1).padStart(2, '0')}-${String((s % 28) + 1).padStart(2, '0')}`,
          bloodGroup: bloodGroups[s % bloodGroups.length],
          isActive: true,
        });
      }
      nameIndex += 27; // Shift deterministic name offset
    }
  }

  // 6. Sample Academic Data (Controlled Small Demonstration Dataset)
  // 4 Representative Exams (maxMark: 50, Internal Examination I)
  const exams: DemoDataset['exams'] = [
    {
      id: 'exam-cse-y1-sub1',
      name: 'Internal Examination I - Programming Fundamentals',
      subjectId: subjects.find((s) => s.code === 'CSE-101')!.id,
      classId: 'cls-cse-y1',
      departmentId: 'dept-cse',
      maximumMark: 50,
      examDate: '2026-09-10',
      createdByFacultyId: 'fac-cse-1',
      isPublished: true,
    },
    {
      id: 'exam-cse-y2-sub3',
      name: 'Internal Examination I - Data Structures & Algorithms',
      subjectId: subjects.find((s) => s.code === 'CSE-201')!.id,
      classId: 'cls-cse-y2',
      departmentId: 'dept-cse',
      maximumMark: 50,
      examDate: '2026-09-11',
      createdByFacultyId: 'fac-cse-3',
      isPublished: true,
    },
    {
      id: 'exam-ece-y1-sub1',
      name: 'Internal Examination I - Basic Electronics',
      subjectId: subjects.find((s) => s.code === 'ECE-101')!.id,
      classId: 'cls-ece-y1',
      departmentId: 'dept-ece',
      maximumMark: 50,
      examDate: '2026-09-10',
      createdByFacultyId: 'fac-ece-1',
      isPublished: true,
    },
    {
      id: 'exam-me-y1-sub1',
      name: 'Internal Examination I - Engineering Mechanics',
      subjectId: subjects.find((s) => s.code === 'ME-101')!.id,
      classId: 'cls-me-y1',
      departmentId: 'dept-me',
      maximumMark: 50,
      examDate: '2026-09-12',
      createdByFacultyId: 'fac-me-1',
      isPublished: true,
    },
  ];

  // 6b. Marks: 25 representative students per exam = 100 marks total
  const marks: DemoDataset['marks'] = [];
  for (const ex of exams) {
    const classStudents = students.filter((s) => s.classId === ex.classId).slice(0, 25);
    for (let i = 0; i < classStudents.length; i++) {
      const st = classStudents[i];
      // Deterministic realistic mark between 24 and 48 out of 50
      const score = 24 + ((i * 7 + 13) % 25);
      marks.push({
        id: `mk-${ex.id}-${st.id}`,
        studentId: st.id,
        examId: ex.id,
        markObtained: score,
        enteredByFacultyId: ex.createdByFacultyId,
      });
    }
  }

  // 6c. Attendance Sessions: 4 representative sessions with non-empty time slots
  const sessionDefs = [
    {
      id: 'sess-cse-y1-01',
      deptId: 'dept-cse',
      classId: 'cls-cse-y1',
      year: 1,
      subjectCode: 'CSE-101',
      facultyId: 'fac-cse-1',
      date: '2026-09-15',
      time: '09:00 AM',
      timeSlot: '09:00 AM - 10:00 AM',
    },
    {
      id: 'sess-cse-y1-02',
      deptId: 'dept-cse',
      classId: 'cls-cse-y1',
      year: 1,
      subjectCode: 'CSE-102',
      facultyId: 'fac-cse-2',
      date: '2026-09-15',
      time: '10:15 AM',
      timeSlot: '10:15 AM - 11:15 AM',
    },
    {
      id: 'sess-cse-y2-01',
      deptId: 'dept-cse',
      classId: 'cls-cse-y2',
      year: 2,
      subjectCode: 'CSE-201',
      facultyId: 'fac-cse-3',
      date: '2026-09-15',
      time: '09:00 AM',
      timeSlot: '09:00 AM - 10:00 AM',
    },
    {
      id: 'sess-ece-y1-01',
      deptId: 'dept-ece',
      classId: 'cls-ece-y1',
      year: 1,
      subjectCode: 'ECE-101',
      facultyId: 'fac-ece-1',
      date: '2026-09-16',
      time: '11:30 AM',
      timeSlot: '11:30 AM - 12:30 PM',
    },
  ];

  const attendanceSessions: DemoDataset['attendanceSessions'] = [];
  const attendanceRecords: DemoDataset['attendanceRecords'] = [];
  const notifications: DemoDataset['notifications'] = [];

  for (const sd of sessionDefs) {
    const subject = subjects.find((s) => s.code === sd.subjectCode)!;
    const classStudents = students.filter((s) => s.classId === sd.classId);

    let present = 0;
    let absent = 0;
    let late = 0;
    let excused = 0;

    for (let i = 0; i < classStudents.length; i++) {
      const st = classStudents[i];
      let status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' = 'PRESENT';
      if (i % 25 === 3) {
        status = 'ABSENT';
        absent++;
      } else if (i % 50 === 7) {
        status = 'LATE';
        late++;
      } else if (i % 99 === 11) {
        status = 'EXCUSED';
        excused++;
      } else {
        present++;
      }

      attendanceRecords.push({
        id: `ar-${sd.id}-${st.id}`,
        attendanceSessionId: sd.id,
        studentId: st.id,
        status,
        markedAt: new Date(`${sd.date}T10:00:00Z`),
        remarks: status !== 'PRESENT' ? `Marked ${status}` : null,
      });
    }

    attendanceSessions.push({
      id: sd.id,
      facultyId: sd.facultyId,
      departmentId: sd.deptId,
      classId: sd.classId,
      academicYear: sd.year,
      subjectId: subject.id,
      attendanceDate: sd.date,
      attendanceTime: sd.time,
      timeSlot: sd.timeSlot,
      totalStudents: classStudents.length,
      presentCount: present,
      absentCount: absent,
      lateCount: late,
      excusedCount: excused,
      createdBy: sd.facultyId,
    });

    // Notify: Class Teacher and HOD of that Department
    const classTeacher = classTeacherAssignments.find(
      (cta) => cta.departmentId === sd.deptId && cta.academicYear === sd.year
    );
    const hod = hodUpdates.find((h) => h.departmentId === sd.deptId);

    if (classTeacher) {
      const teacherUser = users.find((u) => u.facultyId === classTeacher.facultyId);
      if (teacherUser) {
        notifications.push({
          id: `notif-${sd.id}-ct`,
          recipientUserId: teacherUser.id,
          recipientFacultyId: classTeacher.facultyId,
          type: 'ATTENDANCE_MARKED',
          title: `Attendance Marked: ${subject.name}`,
          message: `Attendance for Year ${sd.year} (${sd.timeSlot}) has been submitted. Present: ${present}, Absent: ${absent}.`,
          attendanceSessionId: sd.id,
          isRead: false,
        });
      }
    }

    if (hod && hod.hodFacultyId !== classTeacher?.facultyId) {
      const hodUser = users.find((u) => u.facultyId === hod.hodFacultyId);
      if (hodUser) {
        notifications.push({
          id: `notif-${sd.id}-hod`,
          recipientUserId: hodUser.id,
          recipientFacultyId: hod.hodFacultyId,
          type: 'ATTENDANCE_MARKED',
          title: `Daily Attendance: ${subject.name}`,
          message: `Lecture attendance completed for Year ${sd.year} by faculty ${sd.facultyId}.`,
          attendanceSessionId: sd.id,
          isRead: false,
        });
      }
    }
  }

  // 6d. Faculty Attendance Sample (20 records)
  const facultyAttendance: DemoDataset['facultyAttendance'] = [];
  const deptFaculty = faculty.filter((f) => f.departmentId !== null).slice(0, 20);
  for (let i = 0; i < deptFaculty.length; i++) {
    const f = deptFaculty[i];
    facultyAttendance.push({
      id: `fa-att-${f.id}-2026-09-17`,
      facultyId: f.id,
      date: '2026-09-17',
      status: i % 10 === 4 ? 'LEAVE' : 'PRESENT',
      remarks: i % 10 === 4 ? 'Approved Casual Leave' : null,
    });
  }

  // 6e. Leave Applications Sample (6 records: 2 PENDING, 3 APPROVED, 1 REJECTED)
  const leaveApplications: DemoDataset['leaveApplications'] = [
    {
      id: 'leave-001',
      facultyId: 'fac-cse-2',
      departmentId: 'dept-cse',
      startDate: '2026-09-20',
      endDate: '2026-09-22',
      reason: 'Attending International Conference on AI & Algorithms',
      leaveType: 'CONFERENCE',
      status: 'APPROVED',
      reviewedByFacultyId: 'fac-cse-1',
      reviewRemarks: 'Approved. Arrange lecture substitutions.',
    },
    {
      id: 'leave-002',
      facultyId: 'fac-cse-4',
      departmentId: 'dept-cse',
      startDate: '2026-09-25',
      endDate: '2026-09-26',
      reason: 'Personal medical appointment',
      leaveType: 'MEDICAL',
      status: 'PENDING',
      reviewedByFacultyId: null,
      reviewRemarks: null,
    },
    {
      id: 'leave-003',
      facultyId: 'fac-ece-2',
      departmentId: 'dept-ece',
      startDate: '2026-09-18',
      endDate: '2026-09-19',
      reason: 'Family function',
      leaveType: 'CASUAL',
      status: 'APPROVED',
      reviewedByFacultyId: 'fac-ece-1',
      reviewRemarks: 'Granted.',
    },
    {
      id: 'leave-004',
      facultyId: 'fac-me-3',
      departmentId: 'dept-me',
      startDate: '2026-09-21',
      endDate: '2026-09-23',
      reason: 'Workshop on Advanced Materials',
      leaveType: 'ACADEMIC',
      status: 'APPROVED',
      reviewedByFacultyId: 'fac-me-1',
      reviewRemarks: 'Recommended and approved.',
    },
    {
      id: 'leave-005',
      facultyId: 'fac-ce-2',
      departmentId: 'dept-ce',
      startDate: '2026-09-28',
      endDate: '2026-09-29',
      reason: 'Urgent personal work',
      leaveType: 'CASUAL',
      status: 'PENDING',
      reviewedByFacultyId: null,
      reviewRemarks: null,
    },
    {
      id: 'leave-006',
      facultyId: 'fac-it-3',
      departmentId: 'dept-it',
      startDate: '2026-09-14',
      endDate: '2026-09-15',
      reason: 'Short notice personal trip during midterm assessment cycle',
      leaveType: 'CASUAL',
      status: 'REJECTED',
      reviewedByFacultyId: 'fac-it-1',
      reviewRemarks: 'Cannot approve during scheduled assessment week.',
    },
  ];

  return {
    departments,
    classes,
    subjects,
    users,
    faculty,
    hodUpdates,
    classTeacherAssignments,
    facultyAssignments,
    students,
    exams,
    marks,
    attendanceSessions,
    attendanceRecords,
    facultyAttendance,
    leaveApplications,
    notifications,
  };
}
