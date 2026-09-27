import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bell,
  CheckCheck,
  CalendarCheck,
  Award,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Check,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { AppNotification } from '../types.ts';

type NotificationFilterTab = 'all' | 'marks' | 'attendance' | 'leaves';

export const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<NotificationFilterTab>('all');
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await api.getNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // Benign if offline or unauthorized
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 12000); // 12s poll
    return () => clearInterval(interval);
  }, []);

  // Close panel on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await api.markNotificationAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Ignore
    }
  };

  const handleToggleRead = async (id: string, currentlyRead: boolean) => {
    try {
      if (currentlyRead) {
        await api.markNotificationAsUnread(id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: false } : n)),
        );
        setUnreadCount((prev) => prev + 1);
      } else {
        await api.markNotificationAsRead(id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch {
      // Fallback
    }
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      await api.markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      const now = new Date();
      const diffSecs = Math.floor((now.getTime() - d.getTime()) / 1000);
      if (diffSecs < 60) return 'Just now';
      if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)}m ago`;
      if (diffSecs < 86400) return `${Math.floor(diffSecs / 3600)}h ago`;
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  // Filtered notifications based on active category tab
  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      if (activeTab === 'all') return true;
      if (activeTab === 'marks') {
        return notif.type === 'MARK_DISTRIBUTION';
      }
      if (activeTab === 'attendance') {
        return (
          notif.type === 'ATTENDANCE_WARNING' ||
          notif.type === 'ATTENDANCE_RECORDED'
        );
      }
      if (activeTab === 'leaves') {
        return (
          notif.type === 'LEAVE_APPROVAL' ||
          notif.type === 'LEAVE_APPLICATION'
        );
      }
      return true;
    });
  }, [notifications, activeTab]);

  // Counts for each tab badge
  const tabCounts = useMemo(() => {
    const marks = notifications.filter((n) => n.type === 'MARK_DISTRIBUTION').length;
    const attendance = notifications.filter(
      (n) => n.type === 'ATTENDANCE_WARNING' || n.type === 'ATTENDANCE_RECORDED',
    ).length;
    const leaves = notifications.filter(
      (n) => n.type === 'LEAVE_APPROVAL' || n.type === 'LEAVE_APPLICATION',
    ).length;
    return { all: notifications.length, marks, attendance, leaves };
  }, [notifications]);

  // Check if there are any unread attendance warnings (high urgency)
  const hasUnreadWarnings = useMemo(() => {
    return notifications.some((n) => !n.is_read && n.type === 'ATTENDANCE_WARNING');
  }, [notifications]);

  const renderNotificationIcon = (notif: AppNotification) => {
    switch (notif.type) {
      case 'MARK_DISTRIBUTION':
        return (
          <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/60 text-indigo-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
            <Award className="w-4 h-4" />
          </div>
        );
      case 'ATTENDANCE_WARNING':
        return (
          <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/60 text-amber-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs animate-pulse">
            <AlertTriangle className="w-4 h-4" />
          </div>
        );
      case 'LEAVE_APPROVAL':
        if (notif.metadata?.leaveStatus === 'REJECTED') {
          return (
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/60 text-rose-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
              <XCircle className="w-4 h-4" />
            </div>
          );
        }
        return (
          <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/60 text-emerald-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        );
      case 'ATTENDANCE_RECORDED':
        return (
          <div className="w-8 h-8 rounded-lg bg-cyan-50 border border-cyan-200/60 text-cyan-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
            <CalendarCheck className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/60 text-slate-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-2xs">
            <Bell className="w-4 h-4" />
          </div>
        );
    }
  };

  const getCategoryLabel = (notif: AppNotification) => {
    switch (notif.type) {
      case 'MARK_DISTRIBUTION':
        return { label: 'Mark Distribution', color: 'text-indigo-600' };
      case 'ATTENDANCE_WARNING':
        return { label: 'Attendance Warning', color: 'text-amber-600 font-bold' };
      case 'LEAVE_APPROVAL':
        return {
          label: notif.metadata?.leaveStatus === 'REJECTED' ? 'Leave Rejected' : 'Leave Approved',
          color: notif.metadata?.leaveStatus === 'REJECTED' ? 'text-rose-600' : 'text-emerald-600',
        };
      case 'ATTENDANCE_RECORDED':
        return { label: 'Attendance Session', color: 'text-cyan-700' };
      case 'LEAVE_APPLICATION':
        return { label: 'Leave Application', color: 'text-blue-600' };
      default:
        return { label: 'Academic Alert', color: 'text-slate-600' };
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Navbar Notification Bell Trigger */}
      <button
        id="btn-notification-bell"
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) fetchNotifications();
        }}
        className={`relative flex items-center justify-center w-10 h-10 rounded-lg transition focus:outline-none focus:ring-2 focus:ring-indigo-500 min-h-[40px] ${
          isOpen
            ? 'bg-slate-700 text-white ring-2 ring-indigo-500/50'
            : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
        }`}
        title="View Notifications & Alerts"
        aria-label="View notifications and academic alerts"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="w-4 h-4 text-slate-200" />
        {unreadCount > 0 && (
          <span
            className={`absolute -top-1 -right-1 flex items-center justify-center min-w-5 h-5 px-1 text-white text-[10px] font-bold rounded-full ring-2 ring-slate-900 ${
              hasUnreadWarnings
                ? 'bg-amber-600 animate-pulse'
                : 'bg-rose-600'
            }`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notifications Dropdown Panel */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-[420px] max-w-[420px] bg-white rounded-xl shadow-2xl border border-slate-200 z-50 text-slate-900 animate-in fade-in zoom-in-95 duration-100 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Alerts & Notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-xs text-indigo-300 font-semibold">
                  · {unreadCount} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={loading}
                className="flex items-center space-x-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 transition focus:outline-none"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* Interactive Filter Tabs (Segmented Control per Frontend Design Constitution) */}
          <div className="p-2 bg-slate-50 border-b border-slate-200/80">
            <div className="flex items-center space-x-1 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`flex-1 py-1 px-2 text-xs font-medium rounded-md transition-all ${
                  activeTab === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
                {tabCounts.all > 0 && (
                  <span className="ml-1 text-[10px] text-slate-400">
                    ({tabCounts.all})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('marks')}
                className={`flex-1 py-1 px-2 text-xs font-medium rounded-md transition-all ${
                  activeTab === 'marks'
                    ? 'bg-white text-indigo-900 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Marks
                {tabCounts.marks > 0 && (
                  <span className="ml-1 text-[10px] text-indigo-600 font-bold">
                    ({tabCounts.marks})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('attendance')}
                className={`flex-1 py-1 px-2 text-xs font-medium rounded-md transition-all ${
                  activeTab === 'attendance'
                    ? 'bg-white text-amber-900 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Attendance
                {tabCounts.attendance > 0 && (
                  <span className="ml-1 text-[10px] text-amber-600 font-bold">
                    ({tabCounts.attendance})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leaves')}
                className={`flex-1 py-1 px-2 text-xs font-medium rounded-md transition-all ${
                  activeTab === 'leaves'
                    ? 'bg-white text-emerald-900 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Leaves
                {tabCounts.leaves > 0 && (
                  <span className="ml-1 text-[10px] text-emerald-600 font-bold">
                    ({tabCounts.leaves})
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Notifications List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-35" />
                <p className="text-xs font-medium text-slate-600">
                  {activeTab === 'marks' && 'No mark distribution alerts yet'}
                  {activeTab === 'attendance' && 'No attendance alerts or warnings'}
                  {activeTab === 'leaves' && 'No leave approval updates'}
                  {activeTab === 'all' && 'No notifications at this time'}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs mx-auto">
                  {activeTab === 'marks' &&
                    'Notifications for exam mark distributions and assessment scores will appear here.'}
                  {activeTab === 'attendance' &&
                    'Alerts for low attendance (<75%) and recorded lecture sessions will appear here.'}
                  {activeTab === 'leaves' &&
                    'Updates regarding approved or reviewed leave applications will appear here.'}
                  {activeTab === 'all' &&
                    'Academic updates, attendance warnings, and mark distributions will appear here.'}
                </p>
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const category = getCategoryLabel(notif);
                const isWarning = notif.type === 'ATTENDANCE_WARNING';

                return (
                  <div
                    key={notif.id}
                    id={`notif-item-${notif.id}`}
                    onClick={() => !notif.is_read && handleMarkAsRead(notif.id)}
                    className={`p-3.5 transition cursor-pointer flex items-start space-x-3 ${
                      !notif.is_read
                        ? isWarning
                          ? 'bg-amber-50/40 hover:bg-amber-50/70 border-l-4 border-l-amber-500'
                          : 'bg-indigo-50/40 hover:bg-indigo-50/70 border-l-4 border-l-indigo-600'
                        : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    {/* Icon */}
                    {renderNotificationIcon(notif)}

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      {/* Category & Timestamp (Zero-Pill Discipline: clean unboxed text) */}
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <div className="flex items-center space-x-1.5 truncate">
                          <span className={`font-semibold ${category.color}`}>
                            {category.label}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-500 truncate">
                            {formatTimestamp(notif.created_at)}
                          </span>
                        </div>

                        {/* Read/Unread Toggle Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleRead(notif.id, notif.is_read);
                          }}
                          className={`flex-shrink-0 p-1 rounded hover:bg-slate-200/60 transition ${
                            notif.is_read
                              ? 'text-slate-300 hover:text-slate-500'
                              : 'text-indigo-600 hover:text-indigo-800'
                          }`}
                          title={notif.is_read ? 'Mark as unread' : 'Mark as read'}
                          aria-label={notif.is_read ? 'Mark as unread' : 'Mark as read'}
                        >
                          {notif.is_read ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 block"></span>
                          )}
                        </button>
                      </div>

                      {/* Title */}
                      <h4
                        className={`text-xs leading-snug mb-1 ${
                          !notif.is_read
                            ? 'font-bold text-slate-900'
                            : 'font-medium text-slate-800'
                        }`}
                      >
                        {notif.title}
                      </h4>

                      {/* Message Body */}
                      <p className="text-xs text-slate-600 leading-relaxed break-words whitespace-pre-line">
                        {notif.message}
                      </p>

                      {/* Optional Rich Metadata Context (No pills - clean text lines) */}
                      {notif.metadata && (
                        <div className="mt-2 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                          {notif.metadata.marksObtained !== undefined &&
                            notif.metadata.maximumMark !== undefined && (
                              <div className="flex items-center space-x-1">
                                <span className="font-medium text-slate-700">Score:</span>
                                <span className="font-bold text-indigo-700">
                                  {notif.metadata.marksObtained}/{notif.metadata.maximumMark}
                                </span>
                              </div>
                            )}

                          {notif.metadata.classAverage !== undefined && (
                            <div className="flex items-center space-x-1">
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-medium text-slate-700">Class Avg:</span>
                              <span className="font-semibold text-slate-800">
                                {notif.metadata.classAverage}%
                              </span>
                            </div>
                          )}

                          {notif.metadata.attendancePercentage !== undefined && (
                            <div className="flex items-center space-x-1">
                              <span className="font-medium text-slate-700">Attendance:</span>
                              <span
                                className={`font-bold ${
                                  notif.metadata.attendancePercentage < 75
                                    ? 'text-rose-600'
                                    : 'text-emerald-600'
                                }`}
                              >
                                {notif.metadata.attendancePercentage}%
                              </span>
                              {notif.metadata.requiredPercentage && (
                                <span className="text-[10px] text-slate-400">
                                  (min {notif.metadata.requiredPercentage}%)
                                </span>
                              )}
                            </div>
                          )}

                          {notif.metadata.reviewedBy && (
                            <div className="flex items-center space-x-1">
                              <span className="font-medium text-slate-700">Reviewed By:</span>
                              <span className="text-slate-800 font-semibold">
                                {notif.metadata.reviewedBy}
                              </span>
                            </div>
                          )}

                          {notif.metadata.leaveType && (
                            <div className="flex items-center space-x-1">
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="font-medium text-slate-700">Type:</span>
                              <span className="text-slate-800 font-medium">
                                {notif.metadata.leaveType}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Note */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between text-[10px] text-slate-500">
            <span className="truncate">
              Catholicate College · Real-time Academic Desk
            </span>
            <span className="text-indigo-600 font-semibold flex-shrink-0">
              Auto-updating
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
