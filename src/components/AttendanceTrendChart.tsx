import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Users,
  GraduationCap,
  Calendar,
  AlertCircle,
  Table as TableIcon,
  RefreshCw,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { AttendanceTrendPoint, Department } from '../types.ts';

interface AttendanceTrendChartProps {
  departmentId?: string;
  departmentName?: string;
  classId?: string;
  facultyId?: string;
  studentId?: string;
  showDepartmentFilter?: boolean;
  departments?: Department[];
  title?: string;
  subtitle?: string;
  compact?: boolean;
  allowRoleFocus?: 'ALL' | 'STUDENT_ONLY' | 'FACULTY_ONLY';
}

export const AttendanceTrendChart: React.FC<AttendanceTrendChartProps> = ({
  departmentId: propDepartmentId,
  departmentName: propDepartmentName,
  classId,
  facultyId,
  studentId,
  showDepartmentFilter = false,
  departments = [],
  title = 'Attendance Percentage Trends Over Time',
  subtitle,
  compact = false,
  allowRoleFocus = 'ALL',
}) => {
  const [selectedDeptId, setSelectedDeptId] = useState<string>(propDepartmentId || '');
  const [trends, setTrends] = useState<AttendanceTrendPoint[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Time Range Filter
  const [timeRange, setTimeRange] = useState<'all' | '14d' | '7d'>('all');

  // Series visibility
  const [showStudents, setShowStudents] = useState<boolean>(
    allowRoleFocus === 'ALL' || allowRoleFocus === 'STUDENT_ONLY',
  );
  const [showFaculty, setShowFaculty] = useState<boolean>(
    allowRoleFocus === 'ALL' || allowRoleFocus === 'FACULTY_ONLY',
  );
  const [showThreshold, setShowThreshold] = useState<boolean>(true);

  // Raw data table expansion
  const [showTable, setShowTable] = useState<boolean>(false);

  useEffect(() => {
    if (propDepartmentId !== undefined) {
      setSelectedDeptId(propDepartmentId);
    }
  }, [propDepartmentId]);

  const loadTrends = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAttendanceTrends({
        departmentId: selectedDeptId || undefined,
        classId,
        facultyId,
        studentId,
      });
      setTrends(res.trends || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch attendance trend records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrends();
  }, [selectedDeptId, classId, facultyId, studentId]);

  // Filter trends by time range
  const filteredData = useMemo(() => {
    if (!trends || trends.length === 0) return [];
    if (timeRange === '7d') return trends.slice(-7);
    if (timeRange === '14d') return trends.slice(-14);
    return trends;
  }, [trends, timeRange]);

  // Derived aggregates for summary metrics
  const stats = useMemo(() => {
    if (filteredData.length === 0) {
      return {
        avgStudent: 0,
        avgFaculty: 0,
        minStudent: 0,
        maxStudent: 0,
        daysCount: 0,
      };
    }

    const studentRates = filteredData
      .filter((d) => d.studentTotal > 0)
      .map((d) => d.studentAttendanceRate);
    const facultyRates = filteredData
      .filter((d) => d.facultyTotal > 0)
      .map((d) => d.facultyAttendanceRate);

    const avgStudent =
      studentRates.length > 0
        ? Math.round(
            (studentRates.reduce((a, b) => a + b, 0) / studentRates.length) * 10,
          ) / 10
        : 0;

    const avgFaculty =
      facultyRates.length > 0
        ? Math.round(
            (facultyRates.reduce((a, b) => a + b, 0) / facultyRates.length) * 10,
          ) / 10
        : 0;

    const minStudent = studentRates.length > 0 ? Math.min(...studentRates) : 0;
    const maxStudent = studentRates.length > 0 ? Math.max(...studentRates) : 0;

    return {
      avgStudent,
      avgFaculty,
      minStudent,
      maxStudent,
      daysCount: filteredData.length,
    };
  }, [filteredData]);

  const currentDepartmentName = useMemo(() => {
    if (propDepartmentName) return propDepartmentName;
    if (!selectedDeptId) return 'All Departments (College-Wide)';
    const dept = departments.find((d) => d.id === selectedDeptId);
    return dept ? `${dept.name} (${dept.code})` : 'Selected Department';
  }, [propDepartmentName, selectedDeptId, departments]);

  return (
    <div
      id="attendance-trend-chart-card"
      className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all duration-200"
    >
      {/* Header bar */}
      <div className="p-3.5 sm:p-5 border-b border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 flex-shrink-0">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">{title}</h3>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {subtitle ||
              `Visual time-series tracking daily attendance % (${currentDepartmentName})`}
          </p>
        </div>

        {/* Controls: Department filter & Time range */}
        <div className="flex flex-wrap items-center gap-2">
          {showDepartmentFilter && departments.length > 0 && (
            <select
              id="trend-department-select"
              aria-label="Filter Attendance Trends by Department"
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 sm:py-1.5 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs w-full sm:w-auto"
            >
              <option value="">All Departments (College-Wide)</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          )}

          {/* Time range pills */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold w-full sm:w-auto justify-between sm:justify-start">
            <button
              type="button"
              id="trend-range-all"
              onClick={() => setTimeRange('all')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 sm:py-1 rounded-md transition text-center min-h-[36px] sm:min-h-0 flex items-center justify-center ${
                timeRange === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({trends.length})
            </button>
            <button
              type="button"
              id="trend-range-14d"
              onClick={() => setTimeRange('14d')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 sm:py-1 rounded-md transition text-center min-h-[36px] sm:min-h-0 flex items-center justify-center ${
                timeRange === '14d'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 14D
            </button>
            <button
              type="button"
              id="trend-range-7d"
              onClick={() => setTimeRange('7d')}
              className={`flex-1 sm:flex-initial px-2.5 py-1.5 sm:py-1 rounded-md transition text-center min-h-[36px] sm:min-h-0 flex items-center justify-center ${
                timeRange === '7d'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 7D
            </button>
          </div>

          <button
            type="button"
            id="trend-refresh-btn"
            onClick={loadTrends}
            title="Refresh trend data"
            className="p-2 sm:p-1.5 rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition min-h-[36px] min-w-[36px] flex items-center justify-center"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-indigo-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary KPI Ribbon */}
      {!compact && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 sm:p-3 border-b border-slate-200 bg-slate-50/70 text-center">
          {allowRoleFocus !== 'FACULTY_ONLY' && (
            <div className="p-2.5 bg-white rounded-lg border border-slate-200/80 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-slate-500 truncate">
                <GraduationCap className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />
                <span className="truncate">Student Avg</span>
              </div>
              <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                {loading ? '—' : `${stats.avgStudent}%`}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                Min {stats.minStudent}% • Max {stats.maxStudent}%
              </div>
            </div>
          )}

          {allowRoleFocus !== 'STUDENT_ONLY' && (
            <div className="p-2.5 bg-white rounded-lg border border-slate-200/80 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-slate-500 truncate">
                <Users className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                <span className="truncate">Faculty Avg</span>
              </div>
              <div className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                {loading ? '—' : `${stats.avgFaculty}%`}
              </div>
              <div className="text-[10px] text-slate-400 truncate">High compliance</div>
            </div>
          )}

          <div className="p-2.5 bg-white rounded-lg border border-slate-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-slate-500 truncate">
              <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
              <span className="truncate">Min Threshold</span>
            </div>
            <div className="text-base sm:text-lg font-bold text-rose-600 mt-0.5">75.0%</div>
            <div className="text-[10px] text-slate-400 truncate">University Cutoff</div>
          </div>

          <div className="p-2.5 bg-white rounded-lg border border-slate-200/80 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-center space-x-1 text-[11px] font-semibold text-slate-500 truncate">
              <Calendar className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
              <span className="truncate">Days Logged</span>
            </div>
            <div className="text-base sm:text-lg font-bold text-slate-800 mt-0.5">
              {loading ? '—' : stats.daysCount}
            </div>
            <div className="text-[10px] text-slate-400 truncate">Verified sessions</div>
          </div>
        </div>
      )}

      {/* Interactive Series Toggles */}
      <div className="px-3 sm:px-5 py-2.5 bg-slate-50/40 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Lines:
          </span>

          {allowRoleFocus !== 'FACULTY_ONLY' && (
            <label className="inline-flex items-center space-x-1.5 cursor-pointer font-medium text-slate-700 select-none min-h-[36px]">
              <input
                type="checkbox"
                id="toggle-students-series"
                checked={showStudents}
                onChange={(e) => setShowStudents(e.target.checked)}
                className="w-3.5 h-3.5 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
              />
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-indigo-600 flex-shrink-0"></span>
              <span>Students (%)</span>
            </label>
          )}

          {allowRoleFocus !== 'STUDENT_ONLY' && (
            <label className="inline-flex items-center space-x-1.5 cursor-pointer font-medium text-slate-700 select-none min-h-[36px]">
              <input
                type="checkbox"
                id="toggle-faculty-series"
                checked={showFaculty}
                onChange={(e) => setShowFaculty(e.target.checked)}
                className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
              />
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-600 flex-shrink-0"></span>
              <span>Teachers (%)</span>
            </label>
          )}

          <label className="inline-flex items-center space-x-1.5 cursor-pointer font-medium text-slate-700 select-none min-h-[36px]">
            <input
              type="checkbox"
              id="toggle-threshold-series"
              checked={showThreshold}
              onChange={(e) => setShowThreshold(e.target.checked)}
              className="w-3.5 h-3.5 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
            />
            <span className="inline-block w-3 h-0.5 bg-rose-500 border-dashed flex-shrink-0"></span>
            <span>75% Cutoff</span>
          </label>
        </div>

        {/* Toggle Data Table */}
        <button
          type="button"
          id="toggle-data-table-btn"
          onClick={() => setShowTable(!showTable)}
          className="inline-flex items-center space-x-1 text-slate-600 hover:text-indigo-600 font-medium transition min-h-[36px]"
        >
          <TableIcon className="w-3.5 h-3.5" />
          <span>{showTable ? 'Hide Table' : 'View Date Log'}</span>
          {showTable ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
      </div>

      {/* Main Chart Area */}
      <div className="p-3 sm:p-5">
        {error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        ) : loading ? (
          <div className="h-56 sm:h-64 flex flex-col items-center justify-center space-y-2 text-slate-400 text-xs">
            <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
            <span>Loading verified attendance trends...</span>
          </div>
        ) : filteredData.length === 0 ? (
          <div className="h-56 sm:h-64 flex flex-col items-center justify-center text-slate-400 text-xs">
            <Calendar className="w-8 h-8 text-slate-300 mb-2" />
            <span>No attendance records available for the selected scope.</span>
          </div>
        ) : (
          <div className="w-full" style={{ height: compact ? 200 : 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={filteredData}
                margin={{ top: 10, right: 10, left: -22, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis
                  dataKey="formattedDate"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  interval={filteredData.length > 8 ? Math.ceil(filteredData.length / 5) : 0}
                  dy={4}
                />
                <YAxis
                  domain={[40, 100]}
                  ticks={[50, 60, 70, 75, 80, 90, 100]}
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ paddingBottom: 6, fontSize: '10px' }}
                />

                {/* 75% Regulatory Threshold line */}
                {showThreshold && (
                  <ReferenceLine
                    y={75}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    label={{
                      value: '75% Minimum Mandatory Cutoff',
                      fill: '#dc2626',
                      fontSize: 10,
                      position: 'insideBottomRight',
                      offset: 8,
                    }}
                  />
                )}

                {/* Student Attendance % Line */}
                {showStudents && (
                  <Line
                    type="monotone"
                    dataKey="studentAttendanceRate"
                    name="Student Attendance %"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#4f46e5', strokeWidth: 1.5, stroke: '#ffffff' }}
                    activeDot={{ r: 6, fill: '#4338ca', stroke: '#ffffff', strokeWidth: 2 }}
                    isAnimationActive={true}
                  />
                )}

                {/* Faculty Attendance % Line */}
                {showFaculty && (
                  <Line
                    type="monotone"
                    dataKey="facultyAttendanceRate"
                    name="Teacher Attendance %"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#059669', strokeWidth: 1.5, stroke: '#ffffff' }}
                    activeDot={{ r: 6, fill: '#047857', stroke: '#ffffff', strokeWidth: 2 }}
                    isAnimationActive={true}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Expandable Date-Wise Table Log */}
      {showTable && filteredData.length > 0 && (
        <div className="border-t border-slate-200 bg-slate-50/50 p-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Detailed Date-Wise Attendance Breakdown ({filteredData.length} Lecture Days)
            </h4>
            <span className="text-[11px] text-slate-500">
              Showing official recorded sessions per date
            </span>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-x-auto bg-white max-h-64 overflow-y-auto shadow-2xs">
            <table className="min-w-[560px] w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3 text-center">Student Attendance Rate</th>
                  <th className="py-2 px-3 text-center">Student Sessions</th>
                  <th className="py-2 px-3 text-center">Teacher Attendance Rate</th>
                  <th className="py-2 px-3 text-center">Teacher Present</th>
                  <th className="py-2 px-3 text-center">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {filteredData.map((row) => {
                  const studentEligible = row.studentAttendanceRate >= 75;
                  return (
                    <tr key={row.date} className="hover:bg-slate-50/70">
                      <td className="py-1.5 px-3 font-sans font-semibold text-slate-800">
                        {row.date}{' '}
                        <span className="text-[11px] font-normal text-slate-400">
                          ({row.formattedDate})
                        </span>
                      </td>
                      <td className="py-1.5 px-3 text-center font-bold text-indigo-700">
                        {row.studentAttendanceRate}%
                      </td>
                      <td className="py-1.5 px-3 text-center text-slate-500 font-sans text-[11px]">
                        {row.studentPresent} / {row.studentTotal} present
                      </td>
                      <td className="py-1.5 px-3 text-center font-bold text-emerald-700">
                        {row.facultyAttendanceRate}%
                      </td>
                      <td className="py-1.5 px-3 text-center text-slate-500 font-sans text-[11px]">
                        {row.facultyPresent} / {row.facultyTotal} present
                      </td>
                      <td className="py-1.5 px-3 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            studentEligible
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {studentEligible ? 'Compliant' : 'Shortage Day'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// Tooltip component for Recharts
interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
  dataKey: string;
  payload: AttendanceTrendPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;

  const dataPoint: AttendanceTrendPoint = payload[0].payload;
  const isStudentBelow = dataPoint.studentAttendanceRate < 75;

  return (
    <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl border border-slate-700 text-xs min-w-[200px] z-50">
      <div className="font-bold text-slate-200 border-b border-slate-700 pb-1.5 mb-2 flex items-center justify-between">
        <span>{dataPoint.formattedDate}</span>
        <span className="text-[10px] font-mono text-slate-400">{dataPoint.date}</span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center space-x-1.5 text-indigo-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
            <span>Students:</span>
          </span>
          <span className="font-mono font-bold text-indigo-200">
            {dataPoint.studentAttendanceRate}%
            <span className="text-[10px] font-normal text-slate-400 ml-1">
              ({dataPoint.studentPresent}/{dataPoint.studentTotal})
            </span>
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="flex items-center space-x-1.5 text-emerald-300 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>Teachers:</span>
          </span>
          <span className="font-mono font-bold text-emerald-200">
            {dataPoint.facultyAttendanceRate}%
            <span className="text-[10px] font-normal text-slate-400 ml-1">
              ({dataPoint.facultyPresent}/{dataPoint.facultyTotal})
            </span>
          </span>
        </div>

        <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between text-[10px]">
          <span className="text-slate-400">Statutory 75% Cutoff:</span>
          <span
            className={`font-semibold px-1.5 py-0.2 rounded ${
              isStudentBelow ? 'text-rose-400 bg-rose-950/60' : 'text-emerald-400 bg-emerald-950/60'
            }`}
          >
            {isStudentBelow ? 'BELOW 75%' : 'COMPLIANT'}
          </span>
        </div>
      </div>
    </div>
  );
};
