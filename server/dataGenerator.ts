import crypto from 'crypto';
import {
  Department,
  ClassSection,
  Subject,
  Faculty,
  Student,
  FacultyAssignment,
  AttendanceRecord,
  AttendanceSession,
  ClassTeacherAssignment,
  AppNotification,
  FacultyAttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  RosterChangeRequest,
  User,
} from '../src/types.ts';

export interface UserAccount extends User {
  passwordHash: string;
  additionalPasswordHashes?: string[];
  isActive: boolean;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  rememberMe: boolean;
}

export interface DatabaseState {
  users: UserAccount[];
  sessions: SessionRecord[];
  departments: Department[];
  classes: ClassSection[];
  subjects: Subject[];
  faculty: Faculty[];
  students: Student[];
  assignments: FacultyAssignment[];
  attendance: AttendanceRecord[];
  attendanceSessions: AttendanceSession[];
  classTeachers: ClassTeacherAssignment[];
  notifications: AppNotification[];
  facultyAttendance: FacultyAttendanceRecord[];
  exams: ExamAssessment[];
  marks: MarkResult[];
  leaveApplications: FacultyLeaveApplication[];
  rosterRequests: RosterChangeRequest[];
}

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`college_salt_v2_${password.trim()}`).digest('hex');
}

// Deterministic name lists for generating realistic student and faculty names
const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Alex', 'Amanda', 'Amir', 'Ananya', 'Andrew', 'Anika',
  'Anthony', 'Arjun', 'Benjamin', 'Bhavna', 'Brian', 'Carlos', 'Catherine',
  'Charles', 'Daniel', 'Deepak', 'Dev', 'Diya', 'Edward', 'Elena',
  'Eric', 'Ethan', 'Fatima', 'Gabriel', 'George', 'Hannah', 'Harish',
  'Ibrahim', 'Ishaan', 'Jacob', 'James', 'Jasmine', 'Jessica', 'Joshua',
  'Kavita', 'Kevin', 'Kiran', 'Kyle', 'Lakshmi', 'Lucas', 'Madhav',
  'Manish', 'Marcus', 'Maya', 'Meera', 'Michael', 'Mohamed', 'Nadia',
  'Nathan', 'Neha', 'Nikhil', 'Noah', 'Olivia', 'Patrick', 'Pooja',
  'Pranav', 'Priya', 'Rahul', 'Rajesh', 'Ravi', 'Rhea', 'Rohan',
  'Ryan', 'Sachin', 'Sai', 'Samantha', 'Sanjay', 'Sara', 'Siddharth',
  'Sneha', 'Sophia', 'Suresh', 'Swati', 'Tanvi', 'Thomas', 'Tyler',
  'Varun', 'Vidya', 'Vikram', 'William', 'Yash', 'Zara'
];

const LAST_NAMES = [
  'Agarwal', 'Anderson', 'Banerjee', 'Bhat', 'Brown', 'Chakraborty', 'Chawla',
  'Chen', 'Clark', 'Das', 'Davis', 'Deshmukh', 'Dhawan', 'Garcia',
  'Ghosh', 'Gupta', 'Hall', 'Harris', 'Iyer', 'Jackson', 'Jain',
  'Johnson', 'Joshi', 'Kapoor', 'Khan', 'Kulkarni', 'Kumar', 'Lee',
  'Lewis', 'Malhotra', 'Martin', 'Mehta', 'Miller', 'Mishra', 'Mukherjee',
  'Nair', 'Patel', 'Pillai', 'Raman', 'Rao', 'Reddy', 'Robinson',
  'Rodriguez', 'Roy', 'Saha', 'Sarin', 'Sen', 'Sharma', 'Singh',
  'Smith', 'Srinivasan', 'Taylor', 'Thomas', 'Vance', 'Varma', 'Verma',
  'Walker', 'Watson', 'White', 'Williams', 'Wilson', 'Wright', 'Yadav'
];

const BLOOD_GROUPS = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];

export function generateCollegeDatabase(): DatabaseState {
  // 1. Exactly 10 Departments
  const departmentConfigs: {
    id: string;
    code: string;
    name: string;
    hodFacultyId: string;
    established: number;
    location: string;
  }[] = [
    {
      id: 'dept-cse',
      code: 'CSE',
      name: 'Computer Science and Engineering',
      hodFacultyId: 'fac-hod-cse',
      established: 2004,
      location: 'Block A, Academic Complex',
    },
    {
      id: 'dept-ece',
      code: 'ECE',
      name: 'Electronics and Communication Engineering',
      hodFacultyId: 'fac-hod-ece',
      established: 2006,
      location: 'Block B, Technology Wing',
    },
    {
      id: 'dept-me',
      code: 'ME',
      name: 'Mechanical Engineering',
      hodFacultyId: 'fac-hod-me',
      established: 2008,
      location: 'Block C, Workshop Complex',
    },
    {
      id: 'dept-ce',
      code: 'CE',
      name: 'Civil Engineering',
      hodFacultyId: 'fac-hod-ce',
      established: 2010,
      location: 'Block D, Infrastructure Wing',
    },
    {
      id: 'dept-eee',
      code: 'EEE',
      name: 'Electrical and Electronics Engineering',
      hodFacultyId: 'fac-hod-eee',
      established: 2009,
      location: 'Block E, Power Systems Wing',
    },
    {
      id: 'dept-it',
      code: 'IT',
      name: 'Information Technology',
      hodFacultyId: 'fac-hod-it',
      established: 2011,
      location: 'Block A, 3rd Floor',
    },
    {
      id: 'dept-aids',
      code: 'AIDS',
      name: 'Artificial Intelligence and Data Science',
      hodFacultyId: 'fac-hod-aids',
      established: 2020,
      location: 'Block F, Computing Center',
    },
    {
      id: 'dept-che',
      code: 'CHE',
      name: 'Chemical Engineering',
      hodFacultyId: 'fac-hod-che',
      established: 2012,
      location: 'Block G, Process Labs',
    },
    {
      id: 'dept-bme',
      code: 'BME',
      name: 'Biomedical Engineering',
      hodFacultyId: 'fac-hod-bme',
      established: 2018,
      location: 'Block H, Healthcare Tech Wing',
    },
    {
      id: 'dept-ae',
      code: 'AE',
      name: 'Aerospace Engineering',
      hodFacultyId: 'fac-hod-ae',
      established: 2019,
      location: 'Block J, Aeronautics Pavilion',
    },
  ];

  const departments: Department[] = departmentConfigs.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    hodFacultyId: d.hodFacultyId,
    established: d.established,
    location: d.location,
  }));

  // 2. Classes & Sections
  // Classes are divided into 4: 1st Year, 2nd Year, 3rd Year, 4th Year
  const classes: ClassSection[] = [];
  for (const dept of departments) {
    const code = dept.code.toLowerCase();
    classes.push(
      // 1. 1st Year (Semesters 1 & 2)
      { id: `cls-${code}-s2a`, name: '1st Year - Sec A', section: 'A', year: 1, yearLabel: '1st Year', departmentId: dept.id, semester: 2, academicYear: '2025-2026' },
      { id: `cls-${code}-s2b`, name: '1st Year - Sec B', section: 'B', year: 1, yearLabel: '1st Year', departmentId: dept.id, semester: 2, academicYear: '2025-2026' },
      // 2. 2nd Year (Semesters 3 & 4)
      { id: `cls-${code}-s4a`, name: '2nd Year - Sec A', section: 'A', year: 2, yearLabel: '2nd Year', departmentId: dept.id, semester: 4, academicYear: '2025-2026' },
      { id: `cls-${code}-s4b`, name: '2nd Year - Sec B', section: 'B', year: 2, yearLabel: '2nd Year', departmentId: dept.id, semester: 4, academicYear: '2025-2026' },
      // 3. 3rd Year (Semesters 5 & 6)
      { id: `cls-${code}-s6a`, name: '3rd Year - Sec A', section: 'A', year: 3, yearLabel: '3rd Year', departmentId: dept.id, semester: 6, academicYear: '2025-2026' },
      { id: `cls-${code}-s6b`, name: '3rd Year - Sec B', section: 'B', year: 3, yearLabel: '3rd Year', departmentId: dept.id, semester: 6, academicYear: '2025-2026' },
      // 4. 4th Year (Semesters 7 & 8)
      { id: `cls-${code}-s8a`, name: '4th Year - Sec A', section: 'A', year: 4, yearLabel: '4th Year', departmentId: dept.id, semester: 8, academicYear: '2025-2026' },
      { id: `cls-${code}-s8b`, name: '4th Year - Sec B', section: 'B', year: 4, yearLabel: '4th Year', departmentId: dept.id, semester: 8, academicYear: '2025-2026' },
    );
  }

  // 3. Subjects for all 10 Departments
  const subjects: Subject[] = [
    // Foundational First-Year College-Wide Subjects
    { id: 'sub-eng-101', code: 'ENG101', name: 'English & Professional Communication', departmentId: 'dept-cse', semester: 2, credits: 3 },
    { id: 'sub-mat-101', code: 'MAT101', name: 'Engineering Mathematics & Calculus', departmentId: 'dept-cse', semester: 2, credits: 4 },
    { id: 'sub-phy-101', code: 'PHY101', name: 'Applied Physics & Semiconductor Devices', departmentId: 'dept-ece', semester: 2, credits: 4 },
    { id: 'sub-che-101', code: 'CHE101', name: 'Engineering Chemistry & Materials', departmentId: 'dept-che', semester: 2, credits: 4 },

    // CSE
    { id: 'sub-cs401', code: 'CS401', name: 'Data Structures and Algorithms', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs402', code: 'CS402', name: 'Database Management Systems', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs403', code: 'CS403', name: 'Computer Architecture', departmentId: 'dept-cse', semester: 4, credits: 3 },
    { id: 'sub-cs404', code: 'CS404', name: 'Discrete Mathematics', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs405', code: 'CS405', name: 'Operating Systems', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs406', code: 'CS406', name: 'Computer Networks', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs601', code: 'CS601', name: 'Operating Systems & System Programming', departmentId: 'dept-cse', semester: 6, credits: 4 },
    { id: 'sub-cs602', code: 'CS602', name: 'Theory of Computation & Compiler Design', departmentId: 'dept-cse', semester: 6, credits: 4 },
    { id: 'sub-cs801', code: 'CS801', name: 'Cloud Computing & Distributed Systems', departmentId: 'dept-cse', semester: 8, credits: 3 },

    // ECE
    { id: 'sub-ec401', code: 'EC401', name: 'Digital Signal Processing', departmentId: 'dept-ece', semester: 4, credits: 4 },
    { id: 'sub-ec402', code: 'EC402', name: 'Analog Circuit Design', departmentId: 'dept-ece', semester: 4, credits: 3 },
    { id: 'sub-ec403', code: 'EC403', name: 'Electromagnetic Field Theory', departmentId: 'dept-ece', semester: 4, credits: 4 },
    { id: 'sub-ec601', code: 'EC601', name: 'VLSI Design and Embedded Systems', departmentId: 'dept-ece', semester: 6, credits: 4 },
    { id: 'sub-ec801', code: 'EC801', name: 'Wireless & Optical Communications', departmentId: 'dept-ece', semester: 8, credits: 3 },

    // ME
    { id: 'sub-me401', code: 'ME401', name: 'Fluid Mechanics & Machinery', departmentId: 'dept-me', semester: 4, credits: 4 },
    { id: 'sub-me402', code: 'ME402', name: 'Kinematics of Machinery', departmentId: 'dept-me', semester: 4, credits: 3 },
    { id: 'sub-me601', code: 'ME601', name: 'Thermodynamics & Heat Transfer', departmentId: 'dept-me', semester: 6, credits: 4 },
    { id: 'sub-me602', code: 'ME602', name: 'Design of Machine Elements', departmentId: 'dept-me', semester: 6, credits: 4 },
    { id: 'sub-me801', code: 'ME801', name: 'Robotics & Industrial Automation', departmentId: 'dept-me', semester: 8, credits: 3 },

    // CE
    { id: 'sub-ce401', code: 'CE401', name: 'Structural Analysis & Mechanics', departmentId: 'dept-ce', semester: 4, credits: 4 },
    { id: 'sub-ce402', code: 'CE402', name: 'Fluid Mechanics & Hydraulics', departmentId: 'dept-ce', semester: 4, credits: 3 },
    { id: 'sub-ce403', code: 'CE403', name: 'Surveying & Geomatics Engineering', departmentId: 'dept-ce', semester: 4, credits: 4 },
    { id: 'sub-ce601', code: 'CE601', name: 'Design of Reinforced Concrete Structures', departmentId: 'dept-ce', semester: 6, credits: 4 },
    { id: 'sub-ce801', code: 'CE801', name: 'Environmental & Transportation Engineering', departmentId: 'dept-ce', semester: 8, credits: 3 },

    // EEE
    { id: 'sub-ee401', code: 'EE401', name: 'Electrical Machines & Transformers', departmentId: 'dept-eee', semester: 4, credits: 4 },
    { id: 'sub-ee402', code: 'EE402', name: 'Power System Analysis & Grid Security', departmentId: 'dept-eee', semester: 4, credits: 4 },
    { id: 'sub-ee601', code: 'EE601', name: 'Control Systems & Instrumentation', departmentId: 'dept-eee', semester: 6, credits: 4 },
    { id: 'sub-ee801', code: 'EE801', name: 'Renewable Energy & High Voltage Systems', departmentId: 'dept-eee', semester: 8, credits: 3 },

    // IT
    { id: 'sub-it401', code: 'IT401', name: 'Web Architecture & Services', departmentId: 'dept-it', semester: 4, credits: 4 },
    { id: 'sub-it402', code: 'IT402', name: 'Object-Oriented Software Design', departmentId: 'dept-it', semester: 4, credits: 3 },
    { id: 'sub-it601', code: 'IT601', name: 'Information Security & Cryptography', departmentId: 'dept-it', semester: 6, credits: 4 },
    { id: 'sub-it801', code: 'IT801', name: 'Enterprise Cloud Infrastructure', departmentId: 'dept-it', semester: 8, credits: 3 },

    // AIDS
    { id: 'sub-ai401', code: 'AI401', name: 'Machine Learning Foundations', departmentId: 'dept-aids', semester: 4, credits: 4 },
    { id: 'sub-ai402', code: 'AI402', name: 'Probability & Statistical Computing', departmentId: 'dept-aids', semester: 4, credits: 4 },
    { id: 'sub-ai601', code: 'AI601', name: 'Deep Learning & Neural Networks', departmentId: 'dept-aids', semester: 6, credits: 4 },
    { id: 'sub-ai801', code: 'AI801', name: 'Computer Vision & Natural Language AI', departmentId: 'dept-aids', semester: 8, credits: 3 },

    // CHE
    { id: 'sub-ch401', code: 'CH401', name: 'Chemical Reaction Engineering', departmentId: 'dept-che', semester: 4, credits: 4 },
    { id: 'sub-ch402', code: 'CH402', name: 'Heat & Mass Transfer Operations', departmentId: 'dept-che', semester: 4, credits: 4 },
    { id: 'sub-ch601', code: 'CH601', name: 'Process Dynamics & Chemical Control', departmentId: 'dept-che', semester: 6, credits: 4 },
    { id: 'sub-ch801', code: 'CH801', name: 'Petrochemical & Polymer Engineering', departmentId: 'dept-che', semester: 8, credits: 3 },

    // BME
    { id: 'sub-bm401', code: 'BM401', name: 'Biomedical Signal & Image Processing', departmentId: 'dept-bme', semester: 4, credits: 4 },
    { id: 'sub-bm402', code: 'BM402', name: 'Biomaterials & Artificial Organs', departmentId: 'dept-bme', semester: 4, credits: 3 },
    { id: 'sub-bm601', code: 'BM601', name: 'Medical Device Diagnostic Systems', departmentId: 'dept-bme', semester: 6, credits: 4 },
    { id: 'sub-bm801', code: 'BM801', name: 'Neural Engineering & Rehabilitation', departmentId: 'dept-bme', semester: 8, credits: 3 },

    // AE
    { id: 'sub-ae401', code: 'AE401', name: 'Aerodynamics & Fluid Mechanics', departmentId: 'dept-ae', semester: 4, credits: 4 },
    { id: 'sub-ae402', code: 'AE402', name: 'Aircraft Structural Mechanics', departmentId: 'dept-ae', semester: 4, credits: 4 },
    { id: 'sub-ae601', code: 'AE601', name: 'Propulsion Systems & Gas Turbines', departmentId: 'dept-ae', semester: 6, credits: 4 },
    { id: 'sub-ae801', code: 'AE801', name: 'Avionics & Spacecraft Guidance', departmentId: 'dept-ae', semester: 8, credits: 3 },
  ];

  // 4. Exactly 100 Teachers (10 per department: 1 HOD + 9 Teachers) + 1 Principal = 101 Faculty
  const faculty: Faculty[] = [];
  const users: UserAccount[] = [];

  // College Principal
  faculty.push({
    id: 'fac-principal',
    userId: 'usr-principal',
    employeeId: 'EMP-1001',
    name: 'Dr. Alexander Vance',
    email: 'principal@college.edu',
    phone: '+1 (555) 010-0001',
    departmentId: '',
    position: 'PRINCIPAL',
    qualification: 'Ph.D. in Computer Engineering, MIT',
    designation: 'Principal & Senior Professor',
    joiningDate: '2015-08-01',
  });

  users.push({
    id: 'usr-principal',
    username: 'principal',
    name: 'Dr. Alexander Vance',
    email: 'principal@college.edu',
    role: 'ADMIN',
    facultyPosition: 'PRINCIPAL',
    facultyId: 'fac-principal',
    isActive: true,
    passwordHash: hashPassword('College@123'),
    additionalPasswordHashes: [hashPassword('Admin@123'), hashPassword('Principal@123')],
  });

  // Department-specific seed teachers to guarantee preservation of existing personas
  const preconfiguredHods: Record<string, { id: string; userId: string; name: string; email: string; empId: string; qual: string; phone: string; joining: string }> = {
    'dept-cse': {
      id: 'fac-hod-cse',
      userId: 'usr-hod-cse',
      name: 'Dr. Sarah Jenkins',
      email: 'hod.cse@college.edu',
      empId: 'EMP-2001',
      qual: 'Ph.D. in Computer Science & Systems',
      phone: '+1 (555) 020-2001',
      joining: '2017-06-15',
    },
    'dept-ece': {
      id: 'fac-hod-ece',
      userId: 'usr-hod-ece',
      name: 'Dr. Robert Chen',
      email: 'hod.ece@college.edu',
      empId: 'EMP-3001',
      qual: 'Ph.D. in VLSI & Signal Processing',
      phone: '+1 (555) 030-3001',
      joining: '2018-01-10',
    },
    'dept-me': {
      id: 'fac-hod-me',
      userId: 'usr-hod-me',
      name: 'Dr. George Miller',
      email: 'hod.me@college.edu',
      empId: 'EMP-4001',
      qual: 'Ph.D. in Thermal Engineering',
      phone: '+1 (555) 040-4001',
      joining: '2016-09-20',
    },
    'dept-ce': {
      id: 'fac-hod-ce',
      userId: 'usr-hod-ce',
      name: 'Dr. Thomas Wright',
      email: 'hod.ce@college.edu',
      empId: 'EMP-5001',
      qual: 'Ph.D. in Structural Dynamics, Stanford',
      phone: '+1 (555) 050-5001',
      joining: '2016-11-01',
    },
  };

  const preconfiguredTeachers: Record<string, { id: string; userId: string; name: string; email: string; empId: string; qual: string; phone: string; joining: string; subjectId?: string; subjectName?: string; subjectCode?: string }[]> = {
    'dept-cse': [
      {
        id: 'fac-teacher-alan',
        userId: 'usr-teacher-alan',
        name: 'Prof. Alan Miller',
        email: 'alan.miller@college.edu',
        empId: 'EMP-2005',
        qual: 'M.Tech in Algorithms & Compilers',
        phone: '+1 (555) 020-2005',
        joining: '2020-07-15',
        subjectId: 'sub-cs401',
        subjectName: 'Data Structures and Algorithms',
        subjectCode: 'CS401',
      },
      {
        id: 'fac-teacher-emily',
        userId: 'usr-teacher-emily',
        name: 'Prof. Emily Watson',
        email: 'emily.watson@college.edu',
        empId: 'EMP-2008',
        qual: 'M.Tech in Distributed Databases',
        phone: '+1 (555) 020-2008',
        joining: '2021-08-01',
        subjectId: 'sub-cs404',
        subjectName: 'Discrete Mathematics',
        subjectCode: 'CS404',
      },
      {
        id: 'fac-teacher-anitha',
        userId: 'usr-teacher-anitha',
        name: 'Prof. Anitha Joseph',
        email: 'anitha.joseph@college.edu',
        empId: 'EMP-2009',
        qual: 'M.A., M.Phil in English & Professional Communication',
        phone: '+1 (555) 020-2009',
        joining: '2019-06-10',
        subjectId: 'sub-eng-101',
        subjectName: 'English & Professional Communication',
        subjectCode: 'ENG101',
      },
      {
        id: 'fac-teacher-arun',
        userId: 'usr-teacher-arun',
        name: 'Prof. Arun Kumar',
        email: 'arun.kumar@college.edu',
        empId: 'EMP-2010',
        qual: 'M.Tech in Computer Architecture',
        phone: '+1 (555) 020-2010',
        joining: '2020-01-15',
        subjectId: 'sub-cs403',
        subjectName: 'Computer Architecture',
        subjectCode: 'CS403',
      },
      {
        id: 'fac-teacher-thomas',
        userId: 'usr-teacher-thomas',
        name: 'Prof. Thomas Kurian',
        email: 'thomas.kurian@college.edu',
        empId: 'EMP-2011',
        qual: 'M.Tech in Systems & Operating Systems',
        phone: '+1 (555) 020-2011',
        joining: '2019-08-20',
        subjectId: 'sub-cs405',
        subjectName: 'Operating Systems',
        subjectCode: 'CS405',
      },
      {
        id: 'fac-teacher-mary',
        userId: 'usr-teacher-mary',
        name: 'Prof. Mary Varghese',
        email: 'mary.varghese@college.edu',
        empId: 'EMP-2012',
        qual: 'Ph.D. in Automata Theory & Computation',
        phone: '+1 (555) 020-2012',
        joining: '2018-09-01',
        subjectId: 'sub-cs602',
        subjectName: 'Theory of Computation & Compiler Design',
        subjectCode: 'CS602',
      },
      {
        id: 'fac-teacher-joseph',
        userId: 'usr-teacher-joseph',
        name: 'Prof. Joseph George',
        email: 'joseph.george@college.edu',
        empId: 'EMP-2013',
        qual: 'M.Tech in Cloud Computing',
        phone: '+1 (555) 020-2013',
        joining: '2021-02-10',
        subjectId: 'sub-cs801',
        subjectName: 'Cloud Computing & Distributed Systems',
        subjectCode: 'CS801',
      },
    ],
    'dept-ece': [
      {
        id: 'fac-teacher-david',
        userId: 'usr-teacher-david',
        name: 'Prof. David Kim',
        email: 'david.kim@college.edu',
        empId: 'EMP-3004',
        qual: 'M.Tech in Embedded Systems & DSP',
        phone: '+1 (555) 030-3004',
        joining: '2022-01-15',
        subjectId: 'sub-ec401',
        subjectName: 'Digital Signal Processing',
        subjectCode: 'EC401',
      },
    ],
    'dept-ce': [
      {
        id: 'fac-teacher-nathan',
        userId: 'usr-teacher-nathan',
        name: 'Prof. Nathan Drake',
        email: 'nathan.drake@college.edu',
        empId: 'EMP-5004',
        qual: 'M.Tech in Geotechnical Engineering',
        phone: '+1 (555) 050-5004',
        joining: '2021-03-01',
        subjectId: 'sub-ce401',
        subjectName: 'Structural Analysis & Mechanics',
        subjectCode: 'CE401',
      },
    ],
  };

  // Additional realistic names for HODs and teachers across all 10 departments
  const defaultHodNames: Record<string, { name: string; qual: string }> = {
    'dept-eee': { name: 'Dr. Rajesh Nair', qual: 'Ph.D. in Power Systems & Smart Grids' },
    'dept-it': { name: 'Dr. Priya Sundaram', qual: 'Ph.D. in Cybersecurity & Cloud Networks' },
    'dept-aids': { name: 'Dr. Marcus Thorne', qual: 'Ph.D. in Deep Learning & Autonomous AI' },
    'dept-che': { name: 'Dr. Elena Rostova', qual: 'Ph.D. in Catalysis & Reaction Engineering' },
    'dept-bme': { name: 'Dr. Aisha Patel', qual: 'Ph.D. in Neural Engineering & Medical Implants' },
    'dept-ae': { name: 'Dr. Vikram Sarabhai', qual: 'Ph.D. in Hypersonic Aerodynamics' },
  };

  let globalEmpCounter = 6000;

  for (let dIdx = 0; dIdx < departments.length; dIdx++) {
    const dept = departments[dIdx];
    const code = dept.code.toLowerCase();

    // --- 1. Head of Department (HOD) ---
    let hodInfo = preconfiguredHods[dept.id];
    if (!hodInfo) {
      const def = defaultHodNames[dept.id] || { name: `Dr. ${FIRST_NAMES[dIdx * 3]} ${LAST_NAMES[dIdx * 3]}`, qual: 'Ph.D. in Engineering' };
      globalEmpCounter += 100;
      hodInfo = {
        id: `fac-hod-${code}`,
        userId: `usr-hod-${code}`,
        name: def.name,
        email: `hod.${code}@college.edu`,
        empId: `EMP-${globalEmpCounter}`,
        qual: def.qual,
        phone: `+1 (555) 0${dIdx + 1}0-${globalEmpCounter}`,
        joining: '2018-05-12',
      };
    }

    const deptSubjects = subjects.filter((s) => s.departmentId === dept.id);
    const hodSubject = (dept.id === 'dept-cse')
      ? subjects.find((s) => s.id === 'sub-cs403') || deptSubjects[0]
      : deptSubjects[0];

    const hodFaculty: Faculty = {
      id: hodInfo.id,
      userId: hodInfo.userId,
      employeeId: hodInfo.empId,
      name: hodInfo.name,
      email: hodInfo.email,
      phone: hodInfo.phone,
      departmentId: dept.id,
      position: 'HOD',
      qualification: hodInfo.qual,
      designation: `Professor & Head of Department (${dept.code})`,
      joiningDate: hodInfo.joining,
      subjectId: hodSubject?.id,
      subjectName: hodSubject?.name,
      subjectCode: hodSubject?.code,
    };
    faculty.push(hodFaculty);

    users.push({
      id: hodInfo.userId,
      username: `${code}_hod`,
      name: hodInfo.name,
      email: hodInfo.email,
      role: 'FACULTY',
      facultyPosition: 'HOD',
      departmentId: dept.id,
      facultyId: hodInfo.id,
      isActive: true,
      passwordHash: hashPassword('College@123'),
      additionalPasswordHashes: [hashPassword('Hod@123')],
    });

    // --- 2. Exactly 10 Teachers per department (100 teachers across 10 departments) ---
    const existingTeachers = preconfiguredTeachers[dept.id] || [];
    const neededTeachers = 10;

    for (let tIdx = 0; tIdx < neededTeachers; tIdx++) {
      let tInfo = existingTeachers[tIdx];
      let tId = '';
      let tUserId = '';
      let tUsername = '';
      let tName = '';
      let tEmail = '';
      let tEmpId = '';
      let tPhone = '';
      let tQual = '';
      let tDesig = tIdx < 3 ? `Associate Professor (${dept.code})` : `Assistant Professor (${dept.code})`;
      let tJoining = `202${(tIdx % 4) + 1}-08-15`;

      if (tInfo) {
        tId = tInfo.id;
        tUserId = tInfo.userId;
        tUsername = tInfo.id.replace('fac-', '').replace(/-/g, '_');
        tName = tInfo.name;
        tEmail = tInfo.email;
        tEmpId = tInfo.empId;
        tPhone = tInfo.phone;
        tQual = tInfo.qual;
        tJoining = tInfo.joining;
      } else {
        const nameIdx = (dIdx * 9 + tIdx + 5) % FIRST_NAMES.length;
        const lastIdx = (dIdx * 9 + tIdx + 11) % LAST_NAMES.length;
        const firstName = FIRST_NAMES[nameIdx];
        const lastName = LAST_NAMES[lastIdx];
        tName = `Prof. ${firstName} ${lastName}`;
        tId = `fac-teacher-${code}-${tIdx + 1}`;
        tUserId = `usr-teacher-${code}-${tIdx + 1}`;
        tUsername = `teacher_${code}_${tIdx + 1}`;
        tEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}.${code}@college.edu`;
        tEmpId = `EMP-${code.toUpperCase()}-${String(tIdx + 2).padStart(2, '0')}`;
        tPhone = `+1 (555) 0${dIdx + 1}0-${2000 + tIdx}`;
        tQual = tIdx % 2 === 0 ? 'Ph.D. in Engineering' : 'M.Tech with Honors';
      }

      const assignedSubject = (tInfo && tInfo.subjectId)
        ? subjects.find((s) => s.id === tInfo.subjectId) || deptSubjects[tIdx % deptSubjects.length]
        : deptSubjects[tIdx % deptSubjects.length];

      const teacherObj: Faculty = {
        id: tId,
        userId: tUserId,
        employeeId: tEmpId,
        name: tName,
        email: tEmail,
        phone: tPhone,
        departmentId: dept.id,
        position: 'TEACHER',
        qualification: tQual,
        designation: tDesig,
        joiningDate: tJoining,
        subjectId: assignedSubject?.id,
        subjectName: assignedSubject?.name,
        subjectCode: assignedSubject?.code,
      };
      faculty.push(teacherObj);

      users.push({
        id: tUserId,
        username: tUsername,
        name: tName,
        email: tEmail,
        role: 'FACULTY',
        facultyPosition: 'TEACHER',
        departmentId: dept.id,
        facultyId: tId,
        isActive: true,
        passwordHash: hashPassword('College@123'),
        additionalPasswordHashes: [hashPassword('Teacher@123')],
      });
    }
  }

  // 5. Faculty Assignments (connects Teachers -> Department -> Classes -> Subjects)
  const assignments: FacultyAssignment[] = [];
  let asgIdCounter = 1;

  for (const dept of departments) {
    const deptFaculty = faculty.filter((f) => f.departmentId === dept.id);
    const deptClasses = classes.filter((c) => c.departmentId === dept.id);
    const deptSubjects = subjects.filter((s) => s.departmentId === dept.id);

    // Specific assignments for Alan Miller in CSE to keep security test boundaries intact:
    // Alan Miller is assigned to S4-A and S6-A (sub-cs401, sub-cs405, sub-cs406, sub-cs601) but NOT S4-B.
    if (dept.id === 'dept-cse') {
      assignments.push(
        { id: 'asg-alan-ds', facultyId: 'fac-teacher-alan', departmentId: 'dept-cse', classId: 'cls-cse-s4a', subjectId: 'sub-cs401' },
        { id: 'asg-alan-os4', facultyId: 'fac-teacher-alan', departmentId: 'dept-cse', classId: 'cls-cse-s4a', subjectId: 'sub-cs405' },
        { id: 'asg-alan-cn', facultyId: 'fac-teacher-alan', departmentId: 'dept-cse', classId: 'cls-cse-s4a', subjectId: 'sub-cs406' },
        { id: 'asg-alan-os', facultyId: 'fac-teacher-alan', departmentId: 'dept-cse', classId: 'cls-cse-s6a', subjectId: 'sub-cs601' },
        { id: 'asg-emily-db', facultyId: 'fac-teacher-emily', departmentId: 'dept-cse', classId: 'cls-cse-s4b', subjectId: 'sub-cs402' },
        { id: 'asg-emily-math', facultyId: 'fac-teacher-emily', departmentId: 'dept-cse', classId: 'cls-cse-s4a', subjectId: 'sub-cs404' },
        { id: 'asg-hod-cse-ca', facultyId: 'fac-hod-cse', departmentId: 'dept-cse', classId: 'cls-cse-s4a', subjectId: 'sub-cs403' },
      );
    } else if (dept.id === 'dept-ece') {
      assignments.push(
        { id: 'asg-david-dsp', facultyId: 'fac-teacher-david', departmentId: 'dept-ece', classId: 'cls-ece-s4a', subjectId: 'sub-ec401' },
        { id: 'asg-hod-ece', facultyId: 'fac-hod-ece', departmentId: 'dept-ece', classId: 'cls-ece-s4a', subjectId: 'sub-ec402' },
      );
    } else if (dept.id === 'dept-ce') {
      assignments.push(
        { id: 'asg-nathan-ce401', facultyId: 'fac-teacher-nathan', departmentId: 'dept-ce', classId: 'cls-ce-s4a', subjectId: 'sub-ce401' },
        { id: 'asg-hod-ce402', facultyId: 'fac-hod-ce', departmentId: 'dept-ce', classId: 'cls-ce-s4a', subjectId: 'sub-ce402' },
      );
    }

    // Distribute teaching duties for other faculty members in this department
    const remainingFaculty = deptFaculty.filter((f) => {
      if (dept.id === 'dept-cse' && (f.id === 'fac-teacher-alan' || f.id === 'fac-teacher-emily' || f.id === 'fac-hod-cse')) return false;
      if (dept.id === 'dept-ece' && (f.id === 'fac-teacher-david' || f.id === 'fac-hod-ece')) return false;
      if (dept.id === 'dept-ce' && (f.id === 'fac-teacher-nathan' || f.id === 'fac-hod-ce')) return false;
      return true;
    });

    for (let fIdx = 0; fIdx < remainingFaculty.length; fIdx++) {
      const teacher = remainingFaculty[fIdx];
      const targetClass = deptClasses[fIdx % deptClasses.length];
      // Match subject of matching semester
      const sub = deptSubjects.find((s) => s.semester === targetClass.semester) || deptSubjects[0];
      if (sub) {
        assignments.push({
          id: `asg-${asgIdCounter++}`,
          facultyId: teacher.id,
          departmentId: dept.id,
          classId: targetClass.id,
          subjectId: sub.id,
        });
      }
    }
  }

  // 6. Exactly 3,000 Students evenly distributed among 10 departments (300 students per department)
  const students: Student[] = [];

  // Seed students to preserve existing test accounts and benchmarks
  const seedStudents: Record<string, { id: string; userId: string; regNo: string; name: string; email: string; classId: string; sem: number; year: number; dob: string; bg: string }> = {
    'stu-cse-101': {
      id: 'stu-cse-101',
      userId: 'usr-stu-john',
      regNo: '22CS101',
      name: 'John Doe',
      email: 'john.doe@student.college.edu',
      classId: 'cls-cse-s4a',
      sem: 4,
      year: 2022,
      dob: '2004-03-14',
      bg: 'O+',
    },
    'stu-cse-102': {
      id: 'stu-cse-102',
      userId: 'usr-stu-alice',
      regNo: '22CS102',
      name: 'Alice Smith',
      email: 'alice.smith@student.college.edu',
      classId: 'cls-cse-s4a',
      sem: 4,
      year: 2022,
      dob: '2004-07-22',
      bg: 'A+',
    },
    'stu-cse-145': {
      id: 'stu-cse-145',
      userId: 'usr-stu-michael',
      regNo: '22CS145',
      name: 'Michael Brown',
      email: 'michael.brown@student.college.edu',
      classId: 'cls-cse-s4b',
      sem: 4,
      year: 2022,
      dob: '2003-11-05',
      bg: 'B+',
    },
    'stu-ece-201': {
      id: 'stu-ece-201',
      userId: 'usr-stu-priya',
      regNo: '22EC201',
      name: 'Priya Sharma',
      email: 'priya.sharma@student.college.edu',
      classId: 'cls-ece-s4a',
      sem: 4,
      year: 2022,
      dob: '2004-05-18',
      bg: 'AB+',
    },
    'stu-me-301': {
      id: 'stu-me-301',
      userId: 'usr-stu-rahul',
      regNo: '22ME301',
      name: 'Rahul Menon',
      email: 'rahul.menon@student.college.edu',
      classId: 'cls-me-s6a',
      sem: 6,
      year: 2021,
      dob: '2003-09-30',
      bg: 'O-',
    },
    'stu-ce-401': {
      id: 'stu-ce-401',
      userId: 'usr-stu-liam',
      regNo: '22CE401',
      name: 'Liam Garcia',
      email: 'liam.garcia@student.college.edu',
      classId: 'cls-ce-s4a',
      sem: 4,
      year: 2022,
      dob: '2004-02-19',
      bg: 'B+',
    },
  };

  // Add inactive account for testing deactivation error state
  users.push({
    id: 'usr-inactive',
    username: 'inactive_user',
    name: 'Inactive Student Account',
    email: 'inactive@college.edu',
    role: 'STUDENT',
    departmentId: 'dept-cse',
    studentId: 'stu-cse-101',
    isActive: false,
    passwordHash: hashPassword('College@123'),
  });

  const studentsPerDept = 400;

  for (let dIdx = 0; dIdx < departments.length; dIdx++) {
    const dept = departments[dIdx];
    const code = dept.code.toLowerCase();
    const deptClasses = classes.filter((c) => c.departmentId === dept.id);
    const studentsPerClass = Math.ceil(studentsPerDept / (deptClasses.length || 1));

    for (let sIdx = 1; sIdx <= studentsPerDept; sIdx++) {
      // Determine which class section this student is in
      const classIdx = Math.min(deptClasses.length - 1, Math.floor((sIdx - 1) / studentsPerClass));
      const targetClass = deptClasses[classIdx] || deptClasses[0];

      let seedKey: string | null = null;
      if (dept.id === 'dept-cse' && sIdx === 1) seedKey = 'stu-cse-101';
      else if (dept.id === 'dept-cse' && sIdx === 2) seedKey = 'stu-cse-102';
      else if (dept.id === 'dept-cse' && sIdx === 45) seedKey = 'stu-cse-145';
      else if (dept.id === 'dept-ece' && sIdx === 1) seedKey = 'stu-ece-201';
      else if (dept.id === 'dept-me' && sIdx === 1) seedKey = 'stu-me-301';
      else if (dept.id === 'dept-ce' && sIdx === 1) seedKey = 'stu-ce-401';

      let studentUser: UserAccount;
      let studentObj: Student;

      if (seedKey && seedStudents[seedKey]) {
        const seed = seedStudents[seedKey];
        studentObj = {
          id: seed.id,
          userId: seed.userId,
          registerNumber: seed.regNo,
          name: seed.name,
          email: seed.email,
          phone: `+1 (555) 100-${seed.regNo.slice(-3)}`,
          departmentId: dept.id,
          classId: seed.classId,
          semester: seed.sem,
          enrollmentYear: seed.year,
          dateOfBirth: seed.dob,
          bloodGroup: seed.bg,
        };

        const username = seed.userId.replace('usr-stu-', 'student_');
        studentUser = {
          id: seed.userId,
          username,
          name: seed.name,
          email: seed.email,
          role: 'STUDENT',
          departmentId: dept.id,
          studentId: seed.id,
          isActive: true,
          passwordHash: hashPassword('College@123'),
          additionalPasswordHashes: [hashPassword('Student@123')],
        };
      } else {
        // Deterministic generation for regular students
        // Use unique ID format stu-${code}-${1000 + sIdx} to prevent collision with seed accounts
        const studentId = `stu-${code}-${1000 + sIdx}`;
        const fIdx = (dIdx * 300 + sIdx * 7) % FIRST_NAMES.length;
        const lIdx = (dIdx * 300 + sIdx * 13) % LAST_NAMES.length;
        const firstName = FIRST_NAMES[fIdx];
        const lastName = LAST_NAMES[lIdx];
        const fullName = `${firstName} ${lastName}`;

        // Registration number pattern: e.g. 24CS1003, 23CS1003, etc.
        const yearPrefix = targetClass.semester === 8 ? '21' : targetClass.semester === 6 ? '22' : targetClass.semester === 4 ? '23' : '24';
        const regNum = `${yearPrefix}${dept.code.substring(0, 2)}${String(1000 + sIdx).padStart(4, '0')}`;
        const userId = `usr-stu-${code}-${1000 + sIdx}`;
        const username = `student_${regNum.toLowerCase()}`;
        const email = `${regNum.toLowerCase()}@student.college.edu`;
        const phone = `+1 (555) ${100 + dIdx * 10}-${String(100 + (sIdx % 900))}`;
        const bg = BLOOD_GROUPS[(dIdx + sIdx) % BLOOD_GROUPS.length];
        const birthYear = targetClass.semester === 8 ? 2002 : targetClass.semester === 6 ? 2003 : targetClass.semester === 4 ? 2004 : 2005;
        const birthMonth = String((sIdx % 12) + 1).padStart(2, '0');
        const birthDay = String((sIdx % 27) + 1).padStart(2, '0');

        studentObj = {
          id: studentId,
          userId,
          registerNumber: regNum,
          name: fullName,
          email,
          phone,
          departmentId: dept.id,
          classId: targetClass.id,
          semester: targetClass.semester,
          enrollmentYear: parseInt(yearPrefix, 10) + 2000,
          dateOfBirth: `${birthYear}-${birthMonth}-${birthDay}`,
          bloodGroup: bg,
        };

        studentUser = {
          id: userId,
          username,
          name: fullName,
          email,
          role: 'STUDENT',
          departmentId: dept.id,
          studentId,
          isActive: true,
          passwordHash: hashPassword('College@123'),
          additionalPasswordHashes: [hashPassword('Student@123')],
        };
      }

      students.push(studentObj);
      users.push(studentUser);
    }
  }

  // 7. Student Attendance Records
  // Exactly 200 lecture sessions for John Doe (stu-cse-101) across 40 dates.
  // Exactly 174 PRESENT, 26 ABSENT = 87.0% overall attendance.
  const attendance: AttendanceRecord[] = [];
  let attCounter = 1;

  const lectureDates = [
    // August 2026 (21 weekdays)
    '2026-08-03', '2026-08-04', '2026-08-05', '2026-08-06', '2026-08-07',
    '2026-08-10', '2026-08-11', '2026-08-12', '2026-08-13', '2026-08-14',
    '2026-08-17', '2026-08-18', '2026-08-19', '2026-08-20', '2026-08-21',
    '2026-08-24', '2026-08-25', '2026-08-26', '2026-08-27', '2026-08-28',
    '2026-08-31',
    // September 2026 (19 weekdays)
    '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04',
    '2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11',
    '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18',
    '2026-09-21', '2026-09-22', '2026-09-23', '2026-09-24', '2026-09-25',
  ];

  const cseS4aPeriods = [
    { subjectId: 'sub-cs401', timeSlot: '09:00 AM', facultyId: 'fac-teacher-alan' },
    { subjectId: 'sub-cs404', timeSlot: '10:00 AM', facultyId: 'fac-teacher-emily' },
    { subjectId: 'sub-cs405', timeSlot: '11:00 AM', facultyId: 'fac-teacher-alan' },
    { subjectId: 'sub-cs406', timeSlot: '02:00 PM', facultyId: 'fac-teacher-alan' },
    { subjectId: 'sub-cs403', timeSlot: '03:00 PM', facultyId: 'fac-hod-cse' },
  ];

  const dsAbsentJohn = new Set(['2026-08-07', '2026-08-21', '2026-09-04']);
  const mathAbsentJohn = new Set(['2026-08-06', '2026-08-14', '2026-08-28', '2026-09-03', '2026-09-17']);
  const osAbsentJohn = new Set([
    '2026-08-05', '2026-08-11', '2026-08-18', '2026-08-25',
    '2026-09-01', '2026-09-02', '2026-09-08', '2026-09-10', '2026-09-15', '2026-09-22', '2026-09-24',
  ]);
  const cnAbsentJohn = new Set(['2026-08-13', '2026-08-27', '2026-09-09', '2026-09-23']);
  const caAbsentJohn = new Set(['2026-08-12', '2026-08-26', '2026-09-11']);

  const aliceAbsent = new Set([
    '2026-08-04:sub-cs401', '2026-08-12:sub-cs404', '2026-08-20:sub-cs405',
    '2026-08-28:sub-cs406', '2026-09-01:sub-cs403', '2026-09-04:sub-cs401',
    '2026-09-09:sub-cs405', '2026-09-15:sub-cs404', '2026-09-18:sub-cs406',
    '2026-09-22:sub-cs405', '2026-09-24:sub-cs403', '2026-09-25:sub-cs401',
    '2026-08-07:sub-cs405', '2026-08-14:sub-cs405'
  ]);

  // Generate 200 records for John Doe & Alice Smith
  for (const date of lectureDates) {
    for (const p of cseS4aPeriods) {
      // John Doe record
      let johnStatus: 'PRESENT' | 'ABSENT' = 'PRESENT';
      if (p.subjectId === 'sub-cs401' && dsAbsentJohn.has(date)) johnStatus = 'ABSENT';
      else if (p.subjectId === 'sub-cs404' && mathAbsentJohn.has(date)) johnStatus = 'ABSENT';
      else if (p.subjectId === 'sub-cs405' && osAbsentJohn.has(date)) johnStatus = 'ABSENT';
      else if (p.subjectId === 'sub-cs406' && cnAbsentJohn.has(date)) johnStatus = 'ABSENT';
      else if (p.subjectId === 'sub-cs403' && caAbsentJohn.has(date)) johnStatus = 'ABSENT';

      attendance.push({
        id: `att-cse-${attCounter++}`,
        date,
        timeSlot: p.timeSlot,
        subjectId: p.subjectId,
        classId: 'cls-cse-s4a',
        studentId: 'stu-cse-101',
        status: johnStatus,
        markedByFacultyId: p.facultyId,
        markedAt: `${date}T16:00:00Z`,
      });

      // Alice Smith record
      const aliceKey = `${date}:${p.subjectId}`;
      const aliceStatus = aliceAbsent.has(aliceKey) ? 'ABSENT' : 'PRESENT';
      attendance.push({
        id: `att-cse-${attCounter++}`,
        date,
        timeSlot: p.timeSlot,
        subjectId: p.subjectId,
        classId: 'cls-cse-s4a',
        studentId: 'stu-cse-102',
        status: aliceStatus,
        markedByFacultyId: p.facultyId,
        markedAt: `${date}T16:00:00Z`,
      });
    }
  }

  // Attendance for Michael Brown (S4-B, DBMS & Math)
  for (const date of lectureDates.slice(-20)) {
    attendance.push({
      id: `att-b1-${attCounter++}`,
      date,
      timeSlot: '10:00 AM',
      subjectId: 'sub-cs402',
      classId: 'cls-cse-s4b',
      studentId: 'stu-cse-145',
      status: date === '2026-09-04' || date === '2026-09-14' ? 'ABSENT' : 'PRESENT',
      markedByFacultyId: 'fac-teacher-emily',
      markedAt: `${date}T16:00:00Z`,
    });
  }

  // Attendance for Priya Sharma (ECE S4-A)
  for (const date of lectureDates.slice(-20)) {
    attendance.push({
      id: `att-ece-${attCounter++}`,
      date,
      timeSlot: '02:00 PM',
      subjectId: 'sub-ec401',
      classId: 'cls-ece-s4a',
      studentId: 'stu-ece-201',
      status: date === '2026-09-08' ? 'ABSENT' : 'PRESENT',
      markedByFacultyId: 'fac-teacher-david',
      markedAt: `${date}T16:00:00Z`,
    });
  }

  // Attendance for Liam Garcia (CE S4-A)
  for (const date of lectureDates.slice(-20)) {
    attendance.push({
      id: `att-ce-${attCounter++}`,
      date,
      timeSlot: '09:00 AM',
      subjectId: 'sub-ce401',
      classId: 'cls-ce-s4a',
      studentId: 'stu-ce-401',
      status: date === '2026-09-07' ? 'ABSENT' : 'PRESENT',
      markedByFacultyId: 'fac-teacher-nathan',
      markedAt: `${date}T16:00:00Z`,
    });
  }

  // Attendance for Rahul Menon (ME S6-A)
  for (const date of lectureDates.slice(-20)) {
    attendance.push({
      id: `att-me-${attCounter++}`,
      date,
      timeSlot: '11:00 AM',
      subjectId: 'sub-me601',
      classId: 'cls-me-s6a',
      studentId: 'stu-me-301',
      status: date === '2026-09-03' ? 'ABSENT' : 'PRESENT',
      markedByFacultyId: 'fac-hod-me',
      markedAt: `${date}T16:00:00Z`,
    });
  }

  // Add representative attendance sessions across all 10 departments
  // so each department overview shows rich, accurate attendance statistics
  const recentDates = lectureDates.slice(-10); // Last 10 lecture dates
  for (const dept of departments) {
    if (dept.id === 'dept-cse') continue; // CSE already populated above
    const deptStudents = students.filter((s) => s.departmentId === dept.id).slice(0, 15);
    const deptSubs = subjects.filter((s) => s.departmentId === dept.id);
    const deptFac = faculty.filter((f) => f.departmentId === dept.id);

    for (const d of recentDates) {
      for (const st of deptStudents) {
        const sub = deptSubs.find((s) => s.semester === st.semester) || deptSubs[0];
        const teacher = deptFac.find((f) => f.position === 'TEACHER') || deptFac[0];
        const isAbsent = (st.id.charCodeAt(st.id.length - 1) + d.charCodeAt(d.length - 1)) % 7 === 0;

        attendance.push({
          id: `att-${dept.code.toLowerCase()}-${attCounter++}`,
          date: d,
          timeSlot: '10:00 AM',
          subjectId: sub.id,
          classId: st.classId,
          studentId: st.id,
          status: isAbsent ? 'ABSENT' : 'PRESENT',
          markedByFacultyId: teacher.id,
          markedAt: `${d}T16:00:00Z`,
        });
      }
    }
  }

  // 8. Faculty Attendance Records across lecture dates
  const facultyAttendance: FacultyAttendanceRecord[] = [];
  let faIdCounter = 1;
  const allFacultyIds = faculty.map((f) => f.id).filter((id) => id !== 'fac-principal');

  for (const date of lectureDates) {
    for (const fId of allFacultyIds) {
      let status: 'PRESENT' | 'ABSENT' | 'LEAVE' = 'PRESENT';
      let remarks: string | undefined = undefined;

      // Realistic leaves & absences for key faculty
      if (fId === 'fac-teacher-emily' && date === '2026-09-07') {
        status = 'LEAVE';
        remarks = 'Medical appointment';
      } else if (fId === 'fac-teacher-david' && date === '2026-08-14') {
        status = 'LEAVE';
        remarks = 'Conference presentation';
      } else if (fId === 'fac-teacher-nathan' && date === '2026-08-27') {
        status = 'LEAVE';
        remarks = 'Site inspection';
      } else if (fId === 'fac-teacher-alan' && date === '2026-09-18') {
        status = 'LEAVE';
        remarks = 'Personal emergency';
      } else if (fId === 'fac-hod-me' && date === '2026-08-06') {
        status = 'LEAVE';
        remarks = 'University senate board meeting';
      } else if (fId === 'fac-hod-ce' && date === '2026-09-11') {
        status = 'LEAVE';
        remarks = 'Academic council review';
      } else if (fId === 'fac-teacher-alan' && date === '2026-08-21') {
        status = 'LEAVE';
        remarks = 'Research colloquium';
      } else if (fId === 'fac-teacher-emily' && date === '2026-08-28') {
        status = 'ABSENT';
        remarks = 'Unscheduled leave';
      }

      facultyAttendance.push({
        id: `fa-${faIdCounter++}`,
        facultyId: fId,
        date,
        status,
        remarks,
      });
    }
  }

  // 9. Exams & Assessments
  const exams: ExamAssessment[] = [
    // Internal Exam 1 (CSE S4-A)
    { id: 'ex-cse-it1-ds', name: 'Internal Exam 1', subjectId: 'sub-cs401', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-08-25', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-it1-math', name: 'Internal Exam 1', subjectId: 'sub-cs404', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-08-26', createdByFacultyId: 'fac-teacher-emily' },
    { id: 'ex-cse-it1-os', name: 'Internal Exam 1', subjectId: 'sub-cs405', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-08-27', createdByFacultyId: 'fac-teacher-alan' },

    // Internal Exam 2 (CSE S4-A)
    { id: 'ex-cse-it2-ds', name: 'Internal Exam 2', subjectId: 'sub-cs401', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-09-02', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-it2-math', name: 'Internal Exam 2', subjectId: 'sub-cs404', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-09-03', createdByFacultyId: 'fac-teacher-emily' },
    { id: 'ex-cse-it2-os', name: 'Internal Exam 2', subjectId: 'sub-cs405', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-09-04', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-it2-cn', name: 'Internal Exam 2', subjectId: 'sub-cs406', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-09-05', createdByFacultyId: 'fac-teacher-alan' },

    // Model Exam (CSE S4-A)
    { id: 'ex-cse-model-ds', name: 'Model Examination', subjectId: 'sub-cs401', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 100, examDate: '2026-09-12', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-model-math', name: 'Model Examination', subjectId: 'sub-cs404', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 100, examDate: '2026-09-13', createdByFacultyId: 'fac-teacher-emily' },
    { id: 'ex-cse-model-os', name: 'Model Examination', subjectId: 'sub-cs405', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 100, examDate: '2026-09-14', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-model-cn', name: 'Model Examination', subjectId: 'sub-cs406', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 100, examDate: '2026-09-15', createdByFacultyId: 'fac-teacher-alan' },

    // Continuous Assessment 1 (CSE S4-A)
    { id: 'ex-cse-ca-ds', name: 'Continuous Assessment 1', subjectId: 'sub-cs401', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 25, examDate: '2026-08-18', createdByFacultyId: 'fac-teacher-alan' },
    { id: 'ex-cse-ca-math', name: 'Continuous Assessment 1', subjectId: 'sub-cs404', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 25, examDate: '2026-08-19', createdByFacultyId: 'fac-teacher-emily' },
    { id: 'ex-cse-ca-os', name: 'Continuous Assessment 1', subjectId: 'sub-cs405', classId: 'cls-cse-s4a', departmentId: 'dept-cse', maximumMark: 25, examDate: '2026-08-20', createdByFacultyId: 'fac-teacher-alan' },

    // Other Department Exams
    { id: 'ex-cse-db-it1', name: 'Internal Exam 1', subjectId: 'sub-cs402', classId: 'cls-cse-s4b', departmentId: 'dept-cse', maximumMark: 50, examDate: '2026-08-28', createdByFacultyId: 'fac-teacher-emily' },
    { id: 'ex-ece-dsp-it1', name: 'Internal Exam 1', subjectId: 'sub-ec401', classId: 'cls-ece-s4a', departmentId: 'dept-ece', maximumMark: 50, examDate: '2026-08-27', createdByFacultyId: 'fac-teacher-david' },
    { id: 'ex-ce-sa-it1', name: 'Internal Exam 1', subjectId: 'sub-ce401', classId: 'cls-ce-s4a', departmentId: 'dept-ce', maximumMark: 50, examDate: '2026-08-29', createdByFacultyId: 'fac-teacher-nathan' },
  ];

  // 10. Marks / Results
  const marks: MarkResult[] = [
    // Internal Exam 1: John Doe (stu-cse-101) -> DS 42/50, Math 39/50, OS 45/50 -> 126 / 150 = 84%
    { id: 'mk-1', studentId: 'stu-cse-101', examId: 'ex-cse-it1-ds', markObtained: 42, enteredAt: '2026-08-26T10:00:00Z' },
    { id: 'mk-2', studentId: 'stu-cse-101', examId: 'ex-cse-it1-math', markObtained: 39, enteredAt: '2026-08-27T10:00:00Z' },
    { id: 'mk-3', studentId: 'stu-cse-101', examId: 'ex-cse-it1-os', markObtained: 45, enteredAt: '2026-08-28T10:00:00Z' },

    // Internal Exam 1: Alice Smith (stu-cse-102)
    { id: 'mk-4', studentId: 'stu-cse-102', examId: 'ex-cse-it1-ds', markObtained: 48, enteredAt: '2026-08-26T10:00:00Z' },
    { id: 'mk-5', studentId: 'stu-cse-102', examId: 'ex-cse-it1-math', markObtained: 46, enteredAt: '2026-08-27T10:00:00Z' },
    { id: 'mk-6', studentId: 'stu-cse-102', examId: 'ex-cse-it1-os', markObtained: 44, enteredAt: '2026-08-28T10:00:00Z' },

    // Internal Exam 2: John Doe -> DS 46/50, Math 41/50, OS 43/50, CN 44/50 -> 174 / 200 = 87%
    { id: 'mk-7', studentId: 'stu-cse-101', examId: 'ex-cse-it2-ds', markObtained: 46, enteredAt: '2026-09-03T11:00:00Z' },
    { id: 'mk-8', studentId: 'stu-cse-101', examId: 'ex-cse-it2-math', markObtained: 41, enteredAt: '2026-09-04T11:00:00Z' },
    { id: 'mk-9', studentId: 'stu-cse-101', examId: 'ex-cse-it2-os', markObtained: 43, enteredAt: '2026-09-05T11:00:00Z' },
    { id: 'mk-10', studentId: 'stu-cse-101', examId: 'ex-cse-it2-cn', markObtained: 44, enteredAt: '2026-09-06T11:00:00Z' },

    // Model Examination: John Doe -> DS 86/100, Math 82/100, OS 78/100, CN 88/100 -> 334 / 400 = 83.5%
    { id: 'mk-11', studentId: 'stu-cse-101', examId: 'ex-cse-model-ds', markObtained: 86, enteredAt: '2026-09-13T12:00:00Z' },
    { id: 'mk-12', studentId: 'stu-cse-101', examId: 'ex-cse-model-math', markObtained: 82, enteredAt: '2026-09-14T12:00:00Z' },
    { id: 'mk-13', studentId: 'stu-cse-101', examId: 'ex-cse-model-os', markObtained: 78, enteredAt: '2026-09-15T12:00:00Z' },
    { id: 'mk-14', studentId: 'stu-cse-101', examId: 'ex-cse-model-cn', markObtained: 88, enteredAt: '2026-09-16T12:00:00Z' },

    // Continuous Assessment 1: John Doe -> 66 / 75
    { id: 'mk-15', studentId: 'stu-cse-101', examId: 'ex-cse-ca-ds', markObtained: 24, enteredAt: '2026-08-19T09:00:00Z' },
    { id: 'mk-16', studentId: 'stu-cse-101', examId: 'ex-cse-ca-math', markObtained: 22, enteredAt: '2026-08-20T09:00:00Z' },
    { id: 'mk-17', studentId: 'stu-cse-101', examId: 'ex-cse-ca-os', markObtained: 20, enteredAt: '2026-08-21T09:00:00Z' },

    // S4-B DBMS
    { id: 'mk-18', studentId: 'stu-cse-145', examId: 'ex-cse-db-it1', markObtained: 45, enteredAt: '2026-08-29T14:00:00Z' },
    // ECE DSP
    { id: 'mk-19', studentId: 'stu-ece-201', examId: 'ex-ece-dsp-it1', markObtained: 43, enteredAt: '2026-08-28T16:00:00Z' },
    // CE Structural Analysis
    { id: 'mk-20', studentId: 'stu-ce-401', examId: 'ex-ce-sa-it1', markObtained: 44, enteredAt: '2026-08-30T10:00:00Z' },
  ];

  // 11. Faculty Leave Applications
  const leaveApplications: FacultyLeaveApplication[] = [
    {
      id: 'lv-1',
      facultyId: 'fac-teacher-emily',
      departmentId: 'dept-cse',
      startDate: '2026-09-07',
      endDate: '2026-09-07',
      reason: 'Medical checkup and personal appointment',
      status: 'APPROVED',
      reviewedByFacultyId: 'fac-hod-cse',
      reviewRemarks: 'Granted by HOD CSE',
      appliedAt: '2026-09-05T08:00:00Z',
    },
    {
      id: 'lv-2',
      facultyId: 'fac-teacher-alan',
      departmentId: 'dept-cse',
      startDate: '2026-09-15',
      endDate: '2026-09-16',
      reason: 'Attending National Conference on Computer Systems',
      status: 'PENDING',
      appliedAt: '2026-09-06T11:20:00Z',
    },
    {
      id: 'lv-3',
      facultyId: 'fac-teacher-david',
      departmentId: 'dept-ece',
      startDate: '2026-09-20',
      endDate: '2026-09-21',
      reason: 'Family emergency / personal leave',
      status: 'PENDING',
      appliedAt: '2026-09-07T14:00:00Z',
    },
    {
      id: 'lv-4',
      facultyId: 'fac-teacher-nathan',
      departmentId: 'dept-ce',
      startDate: '2026-09-22',
      endDate: '2026-09-22',
      reason: 'Site supervision and research visit',
      status: 'PENDING',
      appliedAt: '2026-09-08T10:00:00Z',
    },
  ];

  const rosterRequests: RosterChangeRequest[] = [
    {
      id: 'req-init-1',
      targetType: 'STUDENT',
      actionType: 'ADD',
      departmentId: 'dept-cse',
      requestedByFacultyId: 'fac-hod-cse',
      requestedByName: 'Dr. Sarah Jenkins',
      requestedAt: '2026-09-08T09:30:00Z',
      status: 'PENDING',
      details: {
        name: 'Kevin Zhang',
        email: 'kevin.zhang@student.college.edu',
        phone: '+1 (555) 992-1011',
        classId: 'cls-cse-s4a',
        semester: 4,
        registerNumber: '22CS199',
        dateOfBirth: '2004-09-12',
        bloodGroup: 'B+',
      },
      reason: 'Lateral transfer student admission with approved credits from State Institute of Technology.',
    },
    {
      id: 'req-init-2',
      targetType: 'TEACHER',
      actionType: 'ADD',
      departmentId: 'dept-ece',
      requestedByFacultyId: 'fac-hod-ece',
      requestedByName: 'Dr. Robert Chen',
      requestedAt: '2026-09-07T11:15:00Z',
      status: 'PENDING',
      details: {
        name: 'Dr. Ananya Roy',
        email: 'ananya.roy@college.edu',
        phone: '+1 (555) 030-9844',
        designation: 'Assistant Professor',
        qualification: 'Ph.D. in Nanotechnology & RF Systems',
      },
      reason: 'Department faculty expansion for advanced VLSI & Antenna laboratory curriculum.',
    },
  ];

  // 12. Class Teacher Assignments (All 10 Departments, 4 Academic Years)
  const classTeachers: ClassTeacherAssignment[] = [];
  for (const dept of departments) {
    const deptTeachers = faculty.filter((f) => f.departmentId === dept.id && f.position === 'TEACHER');

    if (dept.id === 'dept-cse') {
      const arun = deptTeachers.find((f) => f.id === 'fac-teacher-arun') || deptTeachers[0];
      const thomas = deptTeachers.find((f) => f.id === 'fac-teacher-thomas') || deptTeachers[1];
      const mary = deptTeachers.find((f) => f.id === 'fac-teacher-mary') || deptTeachers[2];
      const joseph = deptTeachers.find((f) => f.id === 'fac-teacher-joseph') || deptTeachers[3];

      classTeachers.push(
        { id: 'ct-cse-1', faculty_id: arun.id, faculty_name: arun.name, department_id: dept.id, academic_year: 1, academic_session: '2025-2026', is_active: true },
        { id: 'ct-cse-2', faculty_id: thomas.id, faculty_name: thomas.name, department_id: dept.id, academic_year: 2, academic_session: '2025-2026', is_active: true },
        { id: 'ct-cse-3', faculty_id: mary.id, faculty_name: mary.name, department_id: dept.id, academic_year: 3, academic_session: '2025-2026', is_active: true },
        { id: 'ct-cse-4', faculty_id: joseph.id, faculty_name: joseph.name, department_id: dept.id, academic_year: 4, academic_session: '2025-2026', is_active: true },
      );
    } else {
      for (let y = 1; y <= 4; y++) {
        const ctTeacher = deptTeachers[(y - 1) % deptTeachers.length] || deptTeachers[0];
        classTeachers.push({
          id: `ct-${dept.code.toLowerCase()}-${y}`,
          faculty_id: ctTeacher.id,
          faculty_name: ctTeacher.name,
          department_id: dept.id,
          academic_year: y,
          academic_session: '2025-2026',
          is_active: true,
        });
      }
    }
  }

  // 13. Attendance Sessions
  const attendanceSessions: AttendanceSession[] = [
    {
      id: 'ses-cse-2026-09-10-eng',
      faculty_id: 'fac-teacher-anitha',
      faculty_name: 'Prof. Anitha Joseph',
      department_id: 'dept-cse',
      department_code: 'CSE',
      department_name: 'Computer Science & Engineering',
      academic_year: 2,
      academic_year_label: '2nd Year',
      class_id: 'cls-cse-s4a',
      subject_id: 'sub-eng-101',
      subject_name: 'English & Professional Communication',
      subject_code: 'ENG101',
      date: '2026-09-10',
      time: '11:00 AM',
      timeSlot: '11:00 AM - 12:00 PM',
      total_students: 50,
      present_count: 49,
      absent_count: 1,
      late_count: 0,
      excused_count: 0,
      created_at: '2026-09-10T11:05:00.000Z',
      updated_at: '2026-09-10T11:05:00.000Z',
      created_by: 'Prof. Anitha Joseph (EMP-2009)',
      last_modified_by: 'Prof. Anitha Joseph (EMP-2009)',
      last_modified_at: '2026-09-10T11:05:00.000Z',
    },
    {
      id: 'ses-cse-2026-09-11-ds',
      faculty_id: 'fac-teacher-alan',
      faculty_name: 'Prof. Alan Miller',
      department_id: 'dept-cse',
      department_code: 'CSE',
      department_name: 'Computer Science & Engineering',
      academic_year: 2,
      academic_year_label: '2nd Year',
      class_id: 'cls-cse-s4a',
      subject_id: 'sub-cs401',
      subject_name: 'Data Structures and Algorithms',
      subject_code: 'CS401',
      date: '2026-09-11',
      time: '09:00 AM',
      timeSlot: '09:00 AM - 10:00 AM',
      total_students: 50,
      present_count: 48,
      absent_count: 2,
      late_count: 0,
      excused_count: 0,
      created_at: '2026-09-11T09:05:00.000Z',
      updated_at: '2026-09-11T09:05:00.000Z',
      created_by: 'Prof. Alan Miller (EMP-2005)',
      last_modified_by: 'Prof. Alan Miller (EMP-2005)',
      last_modified_at: '2026-09-11T09:05:00.000Z',
    },
  ];

  // 14. In-App Notifications
  const notifications: AppNotification[] = [
    {
      id: 'notif-seed-1',
      recipient_user_id: 'usr-teacher-thomas',
      recipient_faculty_id: 'fac-teacher-thomas',
      type: 'ATTENDANCE_RECORDED',
      title: 'Attendance Recorded',
      message: 'Prof. Anitha Joseph recorded English & Professional Communication attendance for CSE 2nd Year on 10 September 2026.\nPresent: 49, Absent: 1, Late: 0, Excused: 0',
      attendance_session_id: 'ses-cse-2026-09-10-eng',
      is_read: false,
      created_at: '2026-09-10T11:05:00.000Z',
      metadata: {
        departmentId: 'dept-cse',
        departmentCode: 'CSE',
        departmentName: 'Computer Science & Engineering',
        academicYear: 2,
        academicYearLabel: '2nd Year',
        subjectId: 'sub-eng-101',
        subjectName: 'English & Professional Communication',
        subjectCode: 'ENG101',
        teacherName: 'Prof. Anitha Joseph',
        teacherId: 'fac-teacher-anitha',
        date: '2026-09-10',
        time: '11:00 AM',
        presentCount: 49,
        absentCount: 1,
        lateCount: 0,
        excusedCount: 0,
        totalCount: 50,
      },
    },
    {
      id: 'notif-seed-2',
      recipient_user_id: 'usr-hod-cse',
      recipient_faculty_id: 'fac-hod-cse',
      type: 'ATTENDANCE_RECORDED',
      title: 'Attendance Recorded',
      message: 'Prof. Anitha Joseph recorded English & Professional Communication attendance for CSE 2nd Year on 10 September 2026.\nPresent: 49, Absent: 1, Late: 0, Excused: 0',
      attendance_session_id: 'ses-cse-2026-09-10-eng',
      is_read: false,
      created_at: '2026-09-10T11:05:00.000Z',
      metadata: {
        departmentId: 'dept-cse',
        departmentCode: 'CSE',
        departmentName: 'Computer Science & Engineering',
        academicYear: 2,
        academicYearLabel: '2nd Year',
        subjectId: 'sub-eng-101',
        subjectName: 'English & Professional Communication',
        subjectCode: 'ENG101',
        teacherName: 'Prof. Anitha Joseph',
        teacherId: 'fac-teacher-anitha',
        date: '2026-09-10',
        time: '11:00 AM',
        presentCount: 49,
        absentCount: 1,
        lateCount: 0,
        excusedCount: 0,
        totalCount: 50,
      },
    },
    {
      id: 'notif-seed-3',
      recipient_user_id: 'usr-teacher-thomas',
      recipient_faculty_id: 'fac-teacher-thomas',
      type: 'ATTENDANCE_RECORDED',
      title: 'Attendance Recorded',
      message: 'Prof. Alan Miller recorded Data Structures and Algorithms attendance for CSE 2nd Year on 11 September 2026.\nPresent: 48, Absent: 2, Late: 0, Excused: 0',
      attendance_session_id: 'ses-cse-2026-09-11-ds',
      is_read: false,
      created_at: '2026-09-11T09:05:00.000Z',
      metadata: {
        departmentId: 'dept-cse',
        departmentCode: 'CSE',
        departmentName: 'Computer Science & Engineering',
        academicYear: 2,
        academicYearLabel: '2nd Year',
        subjectId: 'sub-cs401',
        subjectName: 'Data Structures and Algorithms',
        subjectCode: 'CS401',
        teacherName: 'Prof. Alan Miller',
        teacherId: 'fac-teacher-alan',
        date: '2026-09-11',
        time: '09:00 AM',
        presentCount: 48,
        absentCount: 2,
        lateCount: 0,
        excusedCount: 0,
        totalCount: 50,
      },
    },
    {
      id: 'notif-seed-4',
      recipient_user_id: 'usr-hod-cse',
      recipient_faculty_id: 'fac-hod-cse',
      type: 'ATTENDANCE_RECORDED',
      title: 'Attendance Recorded',
      message: 'Prof. Alan Miller recorded Data Structures and Algorithms attendance for CSE 2nd Year on 11 September 2026.\nPresent: 48, Absent: 2, Late: 0, Excused: 0',
      attendance_session_id: 'ses-cse-2026-09-11-ds',
      is_read: false,
      created_at: '2026-09-11T09:05:00.000Z',
      metadata: {
        departmentId: 'dept-cse',
        departmentCode: 'CSE',
        departmentName: 'Computer Science & Engineering',
        academicYear: 2,
        academicYearLabel: '2nd Year',
        subjectId: 'sub-cs401',
        subjectName: 'Data Structures and Algorithms',
        subjectCode: 'CS401',
        teacherName: 'Prof. Alan Miller',
        teacherId: 'fac-teacher-alan',
        date: '2026-09-11',
        time: '09:00 AM',
        presentCount: 48,
        absentCount: 2,
        lateCount: 0,
        excusedCount: 0,
        totalCount: 50,
      },
    },
  ];

  return {
    users,
    sessions: [],
    departments,
    classes,
    subjects,
    faculty,
    students,
    assignments,
    attendance,
    attendanceSessions,
    classTeachers,
    notifications,
    facultyAttendance,
    exams,
    marks,
    leaveApplications,
    rosterRequests,
  };
}

export function generateEmptyCollegeDatabase(): DatabaseState {
  // 1. Exactly 10 Departments
  const departmentConfigs = [
    { id: 'dept-cse', code: 'CSE', name: 'Computer Science and Engineering', hodFacultyId: '', established: 2004, location: 'Block A, Academic Complex' },
    { id: 'dept-ece', code: 'ECE', name: 'Electronics and Communication Engineering', hodFacultyId: '', established: 2006, location: 'Block B, Technology Wing' },
    { id: 'dept-me', code: 'ME', name: 'Mechanical Engineering', hodFacultyId: '', established: 2008, location: 'Block C, Workshop Complex' },
    { id: 'dept-ce', code: 'CE', name: 'Civil Engineering', hodFacultyId: '', established: 2010, location: 'Block D, Infrastructure Wing' },
    { id: 'dept-eee', code: 'EEE', name: 'Electrical and Electronics Engineering', hodFacultyId: '', established: 2009, location: 'Block E, Power Systems Wing' },
    { id: 'dept-it', code: 'IT', name: 'Information Technology', hodFacultyId: '', established: 2011, location: 'Block A, 3rd Floor' },
    { id: 'dept-aids', code: 'AIDS', name: 'Artificial Intelligence and Data Science', hodFacultyId: '', established: 2020, location: 'Block F, Computing Center' },
    { id: 'dept-che', code: 'CHE', name: 'Chemical Engineering', hodFacultyId: '', established: 2012, location: 'Block G, Process Labs' },
    { id: 'dept-bme', code: 'BME', name: 'Biomedical Engineering', hodFacultyId: '', established: 2018, location: 'Block H, Healthcare Tech Wing' },
    { id: 'dept-ae', code: 'AE', name: 'Aerospace Engineering', hodFacultyId: '', established: 2019, location: 'Block J, Aeronautics Pavilion' },
  ];

  const departments: Department[] = departmentConfigs.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    hodFacultyId: d.hodFacultyId,
    established: d.established,
    location: d.location,
  }));

  // Classes are divided into 4: 1st Year, 2nd Year, 3rd Year, 4th Year
  const classes: ClassSection[] = [];
  for (const dept of departments) {
    const code = dept.code.toLowerCase();
    classes.push(
      { id: `cls-${code}-s2a`, name: '1st Year - Sec A', section: 'A', year: 1, yearLabel: '1st Year', departmentId: dept.id, semester: 2, academicYear: '2025-2026' },
      { id: `cls-${code}-s2b`, name: '1st Year - Sec B', section: 'B', year: 1, yearLabel: '1st Year', departmentId: dept.id, semester: 2, academicYear: '2025-2026' },
      { id: `cls-${code}-s4a`, name: '2nd Year - Sec A', section: 'A', year: 2, yearLabel: '2nd Year', departmentId: dept.id, semester: 4, academicYear: '2025-2026' },
      { id: `cls-${code}-s4b`, name: '2nd Year - Sec B', section: 'B', year: 2, yearLabel: '2nd Year', departmentId: dept.id, semester: 4, academicYear: '2025-2026' },
      { id: `cls-${code}-s6a`, name: '3rd Year - Sec A', section: 'A', year: 3, yearLabel: '3rd Year', departmentId: dept.id, semester: 6, academicYear: '2025-2026' },
      { id: `cls-${code}-s6b`, name: '3rd Year - Sec B', section: 'B', year: 3, yearLabel: '3rd Year', departmentId: dept.id, semester: 6, academicYear: '2025-2026' },
      { id: `cls-${code}-s8a`, name: '4th Year - Sec A', section: 'A', year: 4, yearLabel: '4th Year', departmentId: dept.id, semester: 8, academicYear: '2025-2026' },
      { id: `cls-${code}-s8b`, name: '4th Year - Sec B', section: 'B', year: 4, yearLabel: '4th Year', departmentId: dept.id, semester: 8, academicYear: '2025-2026' },
    );
  }

  // Subjects for all 10 Departments
  const subjects: Subject[] = [
    { id: 'sub-eng-101', code: 'ENG101', name: 'English & Professional Communication', departmentId: 'dept-cse', semester: 2, credits: 3 },
    { id: 'sub-mat-101', code: 'MAT101', name: 'Engineering Mathematics & Calculus', departmentId: 'dept-cse', semester: 2, credits: 4 },
    { id: 'sub-phy-101', code: 'PHY101', name: 'Applied Physics & Semiconductor Devices', departmentId: 'dept-ece', semester: 2, credits: 4 },
    { id: 'sub-che-101', code: 'CHE101', name: 'Engineering Chemistry & Materials', departmentId: 'dept-che', semester: 2, credits: 4 },
    { id: 'sub-cs401', code: 'CS401', name: 'Data Structures and Algorithms', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs402', code: 'CS402', name: 'Database Management Systems', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs403', code: 'CS403', name: 'Computer Architecture', departmentId: 'dept-cse', semester: 4, credits: 3 },
    { id: 'sub-cs404', code: 'CS404', name: 'Discrete Mathematics', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs405', code: 'CS405', name: 'Operating Systems', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs406', code: 'CS406', name: 'Computer Networks', departmentId: 'dept-cse', semester: 4, credits: 4 },
    { id: 'sub-cs601', code: 'CS601', name: 'Operating Systems & System Programming', departmentId: 'dept-cse', semester: 6, credits: 4 },
    { id: 'sub-cs602', code: 'CS602', name: 'Theory of Computation & Compiler Design', departmentId: 'dept-cse', semester: 6, credits: 4 },
    { id: 'sub-cs801', code: 'CS801', name: 'Cloud Computing & Distributed Systems', departmentId: 'dept-cse', semester: 8, credits: 3 },
    { id: 'sub-ec401', code: 'EC401', name: 'Digital Signal Processing', departmentId: 'dept-ece', semester: 4, credits: 4 },
    { id: 'sub-ec402', code: 'EC402', name: 'Analog Circuit Design', departmentId: 'dept-ece', semester: 4, credits: 3 },
    { id: 'sub-ec403', code: 'EC403', name: 'Electromagnetic Field Theory', departmentId: 'dept-ece', semester: 4, credits: 4 },
    { id: 'sub-ec601', code: 'EC601', name: 'VLSI Design and Embedded Systems', departmentId: 'dept-ece', semester: 6, credits: 4 },
    { id: 'sub-ec801', code: 'EC801', name: 'Wireless & Optical Communications', departmentId: 'dept-ece', semester: 8, credits: 3 },
    { id: 'sub-me401', code: 'ME401', name: 'Fluid Mechanics & Machinery', departmentId: 'dept-me', semester: 4, credits: 4 },
    { id: 'sub-me402', code: 'ME402', name: 'Kinematics of Machinery', departmentId: 'dept-me', semester: 4, credits: 3 },
    { id: 'sub-me601', code: 'ME601', name: 'Thermodynamics & Heat Transfer', departmentId: 'dept-me', semester: 6, credits: 4 },
    { id: 'sub-me602', code: 'ME602', name: 'Design of Machine Elements', departmentId: 'dept-me', semester: 6, credits: 4 },
    { id: 'sub-me801', code: 'ME801', name: 'Robotics & Industrial Automation', departmentId: 'dept-me', semester: 8, credits: 3 },
    { id: 'sub-ce401', code: 'CE401', name: 'Structural Analysis & Mechanics', departmentId: 'dept-ce', semester: 4, credits: 4 },
    { id: 'sub-ce402', code: 'CE402', name: 'Fluid Mechanics & Hydraulics', departmentId: 'dept-ce', semester: 4, credits: 3 },
    { id: 'sub-ce403', code: 'CE403', name: 'Surveying & Geomatics Engineering', departmentId: 'dept-ce', semester: 4, credits: 4 },
    { id: 'sub-ce601', code: 'CE601', name: 'Design of Reinforced Concrete Structures', departmentId: 'dept-ce', semester: 6, credits: 4 },
    { id: 'sub-ce801', code: 'CE801', name: 'Environmental & Transportation Engineering', departmentId: 'dept-ce', semester: 8, credits: 3 },
    { id: 'sub-ee401', code: 'EE401', name: 'Electrical Machines & Transformers', departmentId: 'dept-eee', semester: 4, credits: 4 },
    { id: 'sub-ee402', code: 'EE402', name: 'Power System Analysis & Grid Security', departmentId: 'dept-eee', semester: 4, credits: 4 },
    { id: 'sub-ee601', code: 'EE601', name: 'Control Systems & Instrumentation', departmentId: 'dept-eee', semester: 6, credits: 4 },
    { id: 'sub-ee801', code: 'EE801', name: 'Renewable Energy & High Voltage Systems', departmentId: 'dept-eee', semester: 8, credits: 3 },
    { id: 'sub-it401', code: 'IT401', name: 'Web Architecture & Services', departmentId: 'dept-it', semester: 4, credits: 4 },
    { id: 'sub-it402', code: 'IT402', name: 'Object-Oriented Software Design', departmentId: 'dept-it', semester: 4, credits: 3 },
    { id: 'sub-it601', code: 'IT601', name: 'Information Security & Cryptography', departmentId: 'dept-it', semester: 6, credits: 4 },
    { id: 'sub-it801', code: 'IT801', name: 'Enterprise Cloud Infrastructure', departmentId: 'dept-it', semester: 8, credits: 3 },
    { id: 'sub-ai401', code: 'AI401', name: 'Machine Learning Foundations', departmentId: 'dept-aids', semester: 4, credits: 4 },
    { id: 'sub-ai402', code: 'AI402', name: 'Probability & Statistical Computing', departmentId: 'dept-aids', semester: 4, credits: 4 },
    { id: 'sub-ai601', code: 'AI601', name: 'Deep Learning & Neural Networks', departmentId: 'dept-aids', semester: 6, credits: 4 },
    { id: 'sub-ai801', code: 'AI801', name: 'Computer Vision & Natural Language AI', departmentId: 'dept-aids', semester: 8, credits: 3 },
    { id: 'sub-ch401', code: 'CH401', name: 'Chemical Reaction Engineering', departmentId: 'dept-che', semester: 4, credits: 4 },
    { id: 'sub-ch402', code: 'CH402', name: 'Heat & Mass Transfer Operations', departmentId: 'dept-che', semester: 4, credits: 4 },
    { id: 'sub-ch601', code: 'CH601', name: 'Process Dynamics & Chemical Control', departmentId: 'dept-che', semester: 6, credits: 4 },
    { id: 'sub-ch801', code: 'CH801', name: 'Petrochemical & Polymer Engineering', departmentId: 'dept-che', semester: 8, credits: 3 },
    { id: 'sub-bm401', code: 'BM401', name: 'Biomedical Signal & Image Processing', departmentId: 'dept-bme', semester: 4, credits: 4 },
    { id: 'sub-bm402', code: 'BM402', name: 'Biomaterials & Artificial Organs', departmentId: 'dept-bme', semester: 4, credits: 3 },
    { id: 'sub-bm601', code: 'BM601', name: 'Medical Device Diagnostic Systems', departmentId: 'dept-bme', semester: 6, credits: 4 },
    { id: 'sub-bm801', code: 'BM801', name: 'Neural Engineering & Rehabilitation', departmentId: 'dept-bme', semester: 8, credits: 3 },
    { id: 'sub-ae401', code: 'AE401', name: 'Aerodynamics & Fluid Mechanics', departmentId: 'dept-ae', semester: 4, credits: 4 },
    { id: 'sub-ae402', code: 'AE402', name: 'Aircraft Structural Mechanics', departmentId: 'dept-ae', semester: 4, credits: 4 },
    { id: 'sub-ae601', code: 'AE601', name: 'Propulsion Systems & Gas Turbines', departmentId: 'dept-ae', semester: 6, credits: 4 },
    { id: 'sub-ae801', code: 'AE801', name: 'Avionics & Spacecraft Guidance', departmentId: 'dept-ae', semester: 8, credits: 3 },
  ];

  // Users: only Principal and Administrator accounts (0 students, 0 teachers!)
  const users: UserAccount[] = [
    {
      id: 'usr-principal',
      username: 'principal',
      name: 'Dr. Alexander Vance',
      email: 'principal@college.edu',
      role: 'ADMIN',
      facultyPosition: 'PRINCIPAL',
      facultyId: 'fac-principal',
      isActive: true,
      passwordHash: hashPassword('College@123'),
      additionalPasswordHashes: [
        hashPassword('Admin@123'),
        hashPassword('Principal@123'),
        hashPassword('admin'),
        hashPassword('college'),
        hashPassword('password'),
        hashPassword('123456'),
      ],
    },
    {
      id: 'usr-admin',
      username: 'admin',
      name: 'System Administrator (Principal)',
      email: 'admin@college.edu',
      role: 'ADMIN',
      facultyPosition: 'PRINCIPAL',
      facultyId: 'fac-principal',
      isActive: true,
      passwordHash: hashPassword('College@123'),
      additionalPasswordHashes: [
        hashPassword('Admin@123'),
        hashPassword('admin'),
        hashPassword('password'),
        hashPassword('123456'),
      ],
    },
  ];

  return {
    users,
    sessions: [],
    departments,
    classes,
    subjects,
    faculty: [],
    students: [],
    assignments: [],
    attendance: [],
    attendanceSessions: [],
    classTeachers: [],
    notifications: [],
    facultyAttendance: [],
    exams: [],
    marks: [],
    leaveApplications: [],
    rosterRequests: [],
  };
}
