export const UTKAL_DEPARTMENTS = [
    {
        faculty: 'Programmes under departments',
        departments: [
            'MBA',
            'MCA',
            'IMBA',
            'IMCA',
            'MSc',
            'MA',
            'B.Ed',
            'Pharmacy'
        ]
    },
    {
        faculty: 'Arts, Humanities & Social Sciences',
        departments: [
            'Analytical and Applied Economics',
            'Ancient Indian History, Culture and Archaeology',
            'Anthropology',
            'English',
            'History',
            'Law',
            'Library and Information Science',
            'Odia',
            'Philosophy',
            'Political Science',
            'Psychology',
            'Public Administration',
            'Sanskrit',
            'Sociology',
            'University Department Teacher Education',
        ],
    },
    {
        faculty: 'Science & Technology',
        departments: [
            'Biotechnology',
            'Botany',
            'Chemistry',
            'Computer Science & Applications',
            'Geography',
            'Geology',
            'M.Tech (IT)',
            'Mathematics',
            'Physics',
            'Statistics',
            'Pharmaceutical Sciences',
            'Zoology',
        ],
    },
    {
        faculty: 'Business Studies & Management',
        departments: [
            'Business Administration',
            'Commerce',
            'Personnel Management and Industrial Relations',
        ],
    },
    {
        faculty: 'others',
        departments: ['other']
    }
];

export const ALL_DEPARTMENTS = UTKAL_DEPARTMENTS.flatMap((g) => g.departments);
export const SEMESTERS = [1,2,3,4,5,6,7,8,9,10];