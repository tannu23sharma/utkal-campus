import { UTKAL_DEPARTMENTS } from '../constants/departments';

export default function DepartmentSelect({
                                             value,
                                             onChange,
                                             includeAllOption = false,
                                             className = '',
                                         }) {
    return (
        <select value={value} onChange={onChange} className={className}>
            {includeAllOption && <option value="">All Departments</option>}
            {UTKAL_DEPARTMENTS.map((group) => (
                <optgroup key={group.faculty} label={group.faculty}>
                    {group.departments.map((dept) => (
                        <option key={dept} value={dept}>
                            {dept}
                        </option>
                    ))}
                </optgroup>
            ))}
        </select>
    );
}
