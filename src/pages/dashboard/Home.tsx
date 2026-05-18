import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  Grid3X3,
  MessageSquareText,
  Plug,
  Radio,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import ChannelBrandIcon from '../../components/ChannelBrandIcon';
import IntegrationBrandIcon from '../../components/IntegrationBrandIcon';
import { useAppData } from '../../context/AppDataContext';
import type { ConversationThread } from '../../lib/types';

type DrawerChannel = 'whatsapp' | 'messenger' | 'instagram';

type DrawerApp = {
  name: string;
  description: string;
  path: string;
  actionLabel: string;
  status: string;
  connected: boolean;
  accentClassName: string;
  icon: ReactNode;
  primaryMetric: {
    label: string;
    value: string;
  };
  secondaryMetric: {
    label: string;
    value: string;
  };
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

function ConnectionBadge({ connected, label }: { connected: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        connected ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {label}
    </span>
  );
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
        className="group flex h-full min-h-[18rem] flex-col rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#d8d2ff] hover:shadow-[0_24px_70px_rgba(15,23,42,0.12)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div className={`flex h-16 w-16 items-center justify-center rounded-3xl ${app.accentClassName}`}>
            {app.icon}
          </div>
          <ConnectionBadge connected={app.connected} label={app.status} />
        </div>

        <div className="mt-6 min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-gray-950">{app.name}</h2>
          <p className="mt-2 min-h-[3rem] text-sm leading-6 text-gray-500">{app.description}</p>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-4 border-t border-gray-100 pt-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">
              {app.primaryMetric.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-950">{app.primaryMetric.value}</p>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gray-400">
              {app.secondaryMetric.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-gray-950">{app.secondaryMetric.value}</p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between text-sm font-semibold text-[#5b45ff]">
          <span>{app.actionLabel}</span>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#f3f0ff] transition group-hover:bg-[#5b45ff] group-hover:text-white">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </Link>
    </motion.div>
  );
}

export default function Home() {
  const { bootstrap } = useAppData();
  const profileName = bootstrap?.profile?.fullName || 'there';
  const conversations = bootstrap?.conversations || [];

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
      description: 'Operate WhatsApp chats, templates, campaigns, calls, catalog, and profile workflows from the primary business channel.',
      path: '/dashboard/inbox/whatsapp',
      actionLabel: 'Open WhatsApp',
      status: bootstrap?.channel ? 'Connected' : 'Setup needed',
      connected: Boolean(bootstrap?.channel),
      accentClassName: 'bg-emerald-50 text-emerald-700',
      icon: <ChannelBrandIcon channel="whatsapp" className="h-10 w-10" alt="" />,
      primaryMetric: { label: 'Threads', value: String(channelStats.whatsapp.total) },
      secondaryMetric: { label: 'Unread', value: String(channelStats.whatsapp.unread) },
    },
    {
      name: 'Messenger Inbox',
      description: 'A dedicated Messenger workspace for Facebook Page conversations, owners, labels, and customer follow-up.',
      path: '/dashboard/inbox/messenger',
      actionLabel: 'Open Messenger',
      status: bootstrap?.messengerChannel ? 'Connected' : 'Connect Page',
      connected: Boolean(bootstrap?.messengerChannel),
      accentClassName: 'bg-blue-50 text-blue-700',
      icon: <ChannelBrandIcon channel="messenger" className="h-10 w-10" alt="" />,
      primaryMetric: { label: 'Threads', value: String(channelStats.messenger.total) },
      secondaryMetric: { label: 'Unread', value: String(channelStats.messenger.unread) },
    },
    {
      name: 'Instagram Inbox',
      description: 'A separate Instagram DM desk for professional account messages, quick replies, labels, and CRM context.',
      path: '/dashboard/inbox/instagram',
      actionLabel: 'Open Instagram',
      status: bootstrap?.instagramChannel ? 'Connected' : 'Connect IG',
      connected: Boolean(bootstrap?.instagramChannel),
      accentClassName: 'bg-pink-50 text-pink-700',
      icon: <ChannelBrandIcon channel="instagram" className="h-10 w-10" alt="" />,
      primaryMetric: { label: 'Threads', value: String(channelStats.instagram.total) },
      secondaryMetric: { label: 'Unread', value: String(channelStats.instagram.unread) },
    },
    {
      name: 'Meta Ads Manager',
      description: 'Plan, create, monitor, and optimize Meta campaigns without mixing campaign operations into the inbox.',
      path: '/dashboard/ads/meta-ads-manager',
      actionLabel: 'Open Ads Manager',
      status: bootstrap?.adsIntegration?.status === 'ready' ? 'Ready' : 'Connect Ads',
      connected: bootstrap?.adsIntegration?.status === 'ready',
      accentClassName: 'bg-violet-50 text-violet-700',
      icon: <IntegrationBrandIcon brand="ads" className="h-10 w-10" alt="" />,
      primaryMetric: {
        label: 'Account',
        value: bootstrap?.adsIntegration?.adAccountName ? '1' : '0',
      },
      secondaryMetric: {
        label: 'Status',
        value: bootstrap?.adsIntegration?.status === 'ready' ? 'Live' : 'Off',
      },
    },
  ];

  const connectedApps = apps.filter((app) => app.connected).length;
  const totalUnread = channelStats.whatsapp.unread + channelStats.messenger.unread + channelStats.instagram.unread;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="overflow-hidden rounded-[32px] border border-gray-200 bg-white shadow-sm">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:p-8">
          <div className="flex min-w-0 flex-col justify-between gap-8">
            <div>
              <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[#f3f0ff] text-[#5b45ff]">
                <Grid3X3 className="h-7 w-7" />
              </div>
              <h1 className="mt-6 text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">App Drawer</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-500 sm:text-base">
                Welcome back, {profileName}. Choose the app you want to work in.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-400">Connected</p>
                <p className="mt-2 text-2xl font-bold text-gray-950">{connectedApps}/4</p>
              </div>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-400">Unread</p>
                <p className="mt-2 text-2xl font-bold text-gray-950">{totalUnread}</p>
              </div>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gray-400">Latest</p>
                <p className="mt-2 text-2xl font-bold text-gray-950">
                  {formatRelativeTime(recentActivity[0]?.lastMessageAt || recentActivity[0]?.createdAt || null)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[28px] border border-gray-200 bg-[#f8fafc] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-gray-950">Workspace Signals</p>
                <p className="mt-1 text-xs text-gray-500">Live routing health</p>
              </div>
              <Sparkles className="h-5 w-5 text-[#5b45ff]" />
            </div>

            <div className="mt-5 space-y-4">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">Channel separation</p>
                  <p className="truncate text-xs text-gray-500">WhatsApp, Messenger, and Instagram route independently.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Radio className="h-5 w-5 text-blue-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">Conversation sync</p>
                  <p className="truncate text-xs text-gray-500">{conversations.length} total conversations indexed.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <BarChart3 className="h-5 w-5 text-violet-600" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">Ads workspace</p>
                  <p className="truncate text-xs text-gray-500">
                    {bootstrap?.adsIntegration?.status === 'ready' ? 'Meta Ads Manager is ready.' : 'Meta Ads Manager needs connection.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {apps.map((app, index) => (
          <div key={app.name} className="h-full">
            <AppTile app={app} index={index} />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-950">Recent Activity</h2>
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

        <div className="rounded-[28px] border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-950">App Setup</h2>
              <p className="mt-1 text-sm text-gray-500">Connection readiness.</p>
            </div>
            <Plug className="h-5 w-5 text-gray-400" />
          </div>

          <div className="mt-5 space-y-4">
            {apps.map((app) => (
              <Link key={app.name} to={app.connected ? app.path : '/dashboard/connections'} className="flex items-center justify-between gap-3">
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
