import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  MessageSquareText,
  Plug,
  Users,
} from 'lucide-react';
import ChannelBrandIcon from '../../components/ChannelBrandIcon';
import IntegrationBrandIcon from '../../components/IntegrationBrandIcon';
import { useAppData } from '../../context/AppDataContext';
import { appApi } from '../../lib/api';
import type { ConversationThread, EmailConnectionSummary } from '../../lib/types';

type DrawerChannel = 'whatsapp' | 'messenger' | 'instagram';

type DrawerApp = {
  name: string;
  path: string;
  setupPath: string;
  connected: boolean;
  accentClassName: string;
  icon: ReactNode;
  requiresSetup?: boolean;
};

function getThreadChannel(thread: ConversationThread): DrawerChannel {
  const source = thread.source?.trim().toLowerCase() || '';

  if (source === 'messenger' || thread.contactWaId?.startsWith('messenger:')) {
    return 'messenger';
  }

  if (source === 'instagram' || thread.contactWaId?.startsWith('instagram:')) {
    return 'instagram';
  }

  return 'whatsapp';
}

function formatRelativeTime(value: string | null) {
  if (!value) {
    return 'No activity yet';
  }

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return 'No activity yet';
  }

  const diffMs = Date.now() - timestamp;
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60_000));

  if (diffMinutes < 1) {
    return 'Just now';
  }

  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function AppTile({ app, index }: { app: DrawerApp; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.04, ease: [0.4, 0, 0.2, 1] }}
    >
      <Link
        to={app.path}
        className="group flex h-full min-h-[13rem] flex-col items-center justify-center rounded-3xl border border-gray-100 bg-white px-5 py-6 text-center shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#d8d2ff] hover:shadow-md"
      >
        <div className={`flex h-24 w-24 items-center justify-center rounded-[28px] ${app.accentClassName}`}>
          {app.icon}
        </div>
        <h2 className="mt-5 text-base font-semibold text-gray-900">{app.name}</h2>
      </Link>
    </motion.div>
  );
}

export default function Home() {
  const { bootstrap } = useAppData();
  const profileName = bootstrap?.profile?.fullName || 'there';
  const conversations = bootstrap?.conversations || [];
  const [emailConnection, setEmailConnection] = useState<EmailConnectionSummary | null>(null);

  useEffect(() => {
    let isCancelled = false;

    const loadEmailConnection = async () => {
      try {
        const response = await appApi.getEmailConnection();

        if (!isCancelled) {
          setEmailConnection(response.connection);
        }
      } catch {
        if (!isCancelled) {
          setEmailConnection(null);
        }
      }
    };

    void loadEmailConnection();

    return () => {
      isCancelled = true;
    };
  }, []);

  const channelStats = useMemo(() => {
    const stats: Record<DrawerChannel, { total: number; unread: number; latestAt: string | null }> = {
      whatsapp: { total: 0, unread: 0, latestAt: null },
      messenger: { total: 0, unread: 0, latestAt: null },
      instagram: { total: 0, unread: 0, latestAt: null },
    };

    for (const thread of conversations) {
      const channel = getThreadChannel(thread);
      const nextLatestAt = thread.lastMessageAt || thread.createdAt || null;
      stats[channel].total += 1;
      stats[channel].unread += thread.unreadCount || 0;

      if (
        nextLatestAt &&
        (!stats[channel].latestAt || Date.parse(nextLatestAt) > Date.parse(stats[channel].latestAt || ''))
      ) {
        stats[channel].latestAt = nextLatestAt;
      }
    }

    return stats;
  }, [conversations]);

  const recentActivity = useMemo(
    () =>
      [...conversations]
        .sort((left, right) =>
          Date.parse(right.lastMessageAt || right.createdAt || '') -
          Date.parse(left.lastMessageAt || left.createdAt || ''),
        )
        .slice(0, 4),
    [conversations],
  );

  const apps: DrawerApp[] = [
    {
      name: 'WhatsApp Business',
      path: '/dashboard/inbox/whatsapp',
      setupPath: '/dashboard/whatsapp/setup',
      connected: Boolean(bootstrap?.channel),
      accentClassName: 'bg-emerald-50 text-emerald-700',
      icon: <ChannelBrandIcon channel="whatsapp" className="h-16 w-16" alt="" />,
    },
    {
      name: 'Messenger Inbox',
      path: '/dashboard/inbox/messenger',
      setupPath: '/dashboard/messenger/setup',
      connected: Boolean(bootstrap?.messengerChannel),
      accentClassName: 'bg-blue-50 text-blue-700',
      icon: <ChannelBrandIcon channel="messenger" className="h-16 w-16" alt="" />,
    },
    {
      name: 'Instagram Inbox',
      path: '/dashboard/inbox/instagram',
      setupPath: '/dashboard/instagram/setup',
      connected: Boolean(bootstrap?.instagramChannel),
      accentClassName: 'bg-pink-50 text-pink-700',
      icon: <ChannelBrandIcon channel="instagram" className="h-16 w-16" alt="" />,
    },
    {
      name: 'Meta Ads Manager',
      path: '/dashboard/ads/meta-ads-manager',
      setupPath: '/dashboard/ads/setup',
      connected: bootstrap?.adsIntegration?.status === 'ready',
      accentClassName: 'bg-violet-50 text-violet-700',
      icon: <IntegrationBrandIcon brand="ads" className="h-16 w-16" alt="" />,
    },
    {
      name: 'Contacts',
      path: '/dashboard/contacts',
      setupPath: '/dashboard/contacts',
      connected: true,
      requiresSetup: false,
      accentClassName: 'bg-cyan-50 text-cyan-700',
      icon: <Users className="h-16 w-16" />,
    },
    {
      name: 'Email',
      path: '/dashboard/email/inbox',
      setupPath: '/dashboard/email/setup',
      connected: Boolean(emailConnection),
      accentClassName: 'bg-orange-50 text-orange-700',
      icon: <IntegrationBrandIcon brand="email" className="h-16 w-16" alt="" />,
    },
  ];

  const setupApps = apps.filter((app) => app.requiresSetup !== false);
  const connectedApps = setupApps.filter((app) => app.connected).length;
  const totalUnread = channelStats.whatsapp.unread + channelStats.messenger.unread + channelStats.instagram.unread;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900">App Drawer</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">
            Welcome back, {profileName}. Choose the app you want to work in.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {connectedApps} of {setupApps.length} connected
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-semibold text-gray-600 shadow-sm ring-1 ring-gray-100">
            {totalUnread} unread
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {apps.map((app, index) => (
          <div key={app.name} className="h-full">
            <AppTile app={app} index={index} />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-3xl border border-gray-100 bg-white px-5 py-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">Recent Activity</h2>
              <p className="mt-1 text-sm text-gray-500">Latest conversations across separated apps.</p>
            </div>
            <MessageSquareText className="h-5 w-5 text-gray-400" />
          </div>

          <div className="mt-5 divide-y divide-gray-100">
            {recentActivity.length > 0 ? (
              recentActivity.map((thread) => {
                const channel = getThreadChannel(thread);

                return (
                  <Link
                    key={thread.id}
                    to={`/dashboard/inbox/${channel}`}
                    className="flex items-center gap-3 py-3 transition hover:bg-gray-50"
                  >
                    <ChannelBrandIcon channel={channel} className="h-8 w-8 shrink-0" alt="" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {thread.contactName || thread.displayPhone || thread.contactWaId}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-gray-500">{thread.lastMessageText || 'No messages yet'}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-medium text-gray-400">
                        {formatRelativeTime(thread.lastMessageAt || thread.createdAt)}
                      </p>
                      {thread.unreadCount > 0 ? (
                        <span className="mt-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#5b45ff] px-1.5 text-[10px] font-semibold text-white">
                          {thread.unreadCount}
                        </span>
                      ) : null}
                    </div>
                  </Link>
                );
              })
            ) : (
              <div className="py-8 text-sm text-gray-500">No conversation activity yet.</div>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white px-5 py-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900">App Setup</h2>
              <p className="mt-1 text-sm text-gray-500">Connection readiness.</p>
            </div>
            <Plug className="h-5 w-5 text-gray-400" />
          </div>

          <div className="mt-5 space-y-4">
            {setupApps.map((app) => (
              <Link key={app.name} to={app.connected ? app.path : app.setupPath} className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-sm font-semibold text-gray-800">{app.name}</span>
                {app.connected ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : (
                  <span className="shrink-0 rounded-full bg-[#f3f0ff] px-2.5 py-1 text-xs font-semibold text-[#5b45ff]">
                    Connect
                  </span>
                )}
              </Link>
            ))}
          </div>

          <Link
            to="/dashboard/connections"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm font-semibold text-gray-700 transition hover:border-[#d8d2ff] hover:bg-[#f6f4ff] hover:text-[#5b45ff]"
          >
            Manage connections
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
