import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Archive,
  Ban,
  CalendarDays,
  Code2,
  ExternalLink,
  FileText,
  Forward,
  Inbox as InboxIcon,
  Loader2,
  Mail,
  MailOpen,
  MoreHorizontal,
  Plus,
  RefreshCcw,
  Reply,
  ReplyAll,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
} from 'lucide-react';
import { appApi } from '../../lib/api';
import type { EmailConnectionSummary, EmailMessage } from '../../lib/types';

type MailFolderId = 'inbox' | 'drafts' | 'sent' | 'spam' | 'trash' | 'archive';

type MailFolder = {
  id: MailFolderId;
  label: string;
  icon: typeof InboxIcon;
};

const mailFolders: MailFolder[] = [
  { id: 'inbox', label: 'Inbox', icon: InboxIcon },
  { id: 'drafts', label: 'Drafts', icon: FileText },
  { id: 'sent', label: 'Sent', icon: Send },
  { id: 'spam', label: 'Spam', icon: Ban },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'archive', label: 'Archive', icon: Archive },
];

const pageVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
};

const listVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.035 },
  },
};

const rowVariants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0 },
};

function normalizeFolder(value: string | null | undefined): MailFolderId {
  const normalized = String(value || '').toLowerCase();

  if (normalized.includes('draft')) return 'drafts';
  if (normalized.includes('sent')) return 'sent';
  if (normalized.includes('spam') || normalized.includes('junk')) return 'spam';
  if (normalized.includes('trash') || normalized.includes('bin')) return 'trash';
  if (normalized.includes('archive')) return 'archive';

  return 'inbox';
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildEmailPreviewDocument(message: EmailMessage | null) {
  const htmlBody = message?.htmlBody?.trim();
  const textBody = message?.textBody?.trim() || message?.previewText?.trim() || 'No message content available.';
  const body = htmlBody || `<pre>${escapeHtml(textBody)}</pre>`;

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <base target="_blank" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: #ffffff;
        color: #1f2937;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 15px;
        line-height: 1.55;
      }
      body {
        padding: 24px;
      }
      img {
        max-width: 100%;
        height: auto;
      }
      a {
        color: #4f46e5;
      }
      pre {
        margin: 0;
        white-space: pre-wrap;
        word-break: break-word;
        font-family: inherit;
      }
      table {
        max-width: 100%;
      }
    </style>
  </head>
  <body>${body}</body>
</html>`;
}

function formatListDate(value: string | null) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatDetailDate(value: string | null) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getSenderLabel(message: EmailMessage) {
  return message.fromName || message.fromEmail || 'Unknown sender';
}

function getSenderInitial(message: EmailMessage | null) {
  const label = message ? getSenderLabel(message) : 'M';
  return label.trim().charAt(0).toUpperCase() || 'M';
}

function getMessageSearchText(message: EmailMessage) {
  return [
    message.subject,
    message.fromName,
    message.fromEmail,
    message.previewText,
    message.textBody,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function MailActionButton({
  icon: Icon,
  label,
}: {
  icon: typeof Reply;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-gray-500 transition duration-200 hover:-translate-y-0.5 hover:bg-gray-100 hover:text-gray-900 active:translate-y-0 active:scale-95"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export default function EmailInbox() {
  const navigate = useNavigate();
  const [connection, setConnection] = useState<EmailConnectionSummary | null>(null);
  const [messages, setMessages] = useState<EmailMessage[]>([]);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [activeFolder, setActiveFolder] = useState<MailFolderId>('inbox');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { connection: emailConnection } = await appApi.getEmailConnection();

      setConnection(emailConnection);

      if (!emailConnection) {
        setMessages([]);
        setSelectedMessageId(null);
        return;
      }

      const inboxResult = await appApi.getEmailInbox();

      const orderedMessages = inboxResult.messages.slice().sort((a, b) => {
        const aTime = a.receivedAt ? Date.parse(a.receivedAt) : 0;
        const bTime = b.receivedAt ? Date.parse(b.receivedAt) : 0;
        return bTime - aTime;
      });
      setMessages(orderedMessages);
      setSelectedMessageId((current) => current || orderedMessages[0]?.id || null);
    } catch (loadError) {
      const message =
        loadError instanceof Error
          ? loadError.message
          : 'Unable to load your email inbox right now.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  const folderCounts = useMemo(() => {
    const counts = new Map<MailFolderId, number>();

    for (const folder of mailFolders) {
      counts.set(folder.id, 0);
    }

    for (const message of messages) {
      const folder = normalizeFolder(message.folder);
      counts.set(folder, (counts.get(folder) || 0) + 1);
    }

    counts.set('inbox', messages.length);

    return counts;
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();
    const folderMessages =
      activeFolder === 'inbox'
        ? messages
        : messages.filter((message) => normalizeFolder(message.folder) === activeFolder);

    if (!normalizedSearch) {
      return folderMessages;
    }

    return folderMessages.filter((message) => getMessageSearchText(message).includes(normalizedSearch));
  }, [activeFolder, messages, searchQuery]);

  useEffect(() => {
    if (filteredMessages.length === 0) {
      setSelectedMessageId(null);
      return;
    }

    const hasSelectedMessage = filteredMessages.some((message) => message.id === selectedMessageId);

    if (!hasSelectedMessage) {
      setSelectedMessageId(filteredMessages[0].id);
    }
  }, [filteredMessages, selectedMessageId]);

  const selectedMessage =
    filteredMessages.find((message) => message.id === selectedMessageId) ||
    filteredMessages[0] ||
    null;
  const unreadCount = messages.filter((message) => message.isUnread).length;
  const hasEmailConnection = Boolean(connection);

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={pageVariants}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      className="space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-950">Email Inbox</h1>
          <p className="mt-1 text-sm text-gray-500">
            Read and manage connected mailbox messages from the Inbox workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard/emails?setup=1')}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-gray-300 hover:text-gray-950 active:translate-y-0 active:scale-95"
          >
            <Settings className="h-4 w-4" />
            Mail settings
          </button>
          <button
            type="button"
            onClick={() => void loadInbox()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#5b45ff] px-4 text-sm font-semibold text-white shadow-sm shadow-[#5b45ff]/20 transition duration-200 hover:-translate-y-0.5 hover:bg-[#4f3df1] active:translate-y-0 active:scale-95"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCcw className="h-4 w-4" />}
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-[28px] border border-gray-200 bg-white shadow-sm lg:h-[calc(100dvh-11rem)] lg:min-h-[680px]">
        <div className="grid border-b border-gray-100 bg-white lg:grid-cols-[232px_380px_minmax(0,1fr)]">
          <div className="flex h-16 items-center gap-3 border-b border-gray-100 px-5 lg:border-b-0 lg:border-r">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5b45ff]/10 text-[#5b45ff]">
              <Mail className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-950">Connektly Mail</p>
              <p className="text-xs text-gray-500">
                {connection?.emailAddress || 'Email provider'}
              </p>
            </div>
          </div>

          <div className="flex h-16 items-center border-b border-gray-100 px-4 lg:border-b-0 lg:border-r">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search mail"
                className="h-10 w-full rounded-2xl border border-transparent bg-gray-100 pl-10 pr-4 text-sm text-gray-900 outline-none transition duration-200 placeholder:text-gray-500 focus:border-[#5b45ff]/40 focus:bg-white focus:ring-4 focus:ring-[#5b45ff]/10"
              />
            </div>
          </div>

          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <CalendarDays className="h-4 w-4" />
              <span>{filteredMessages.length} messages</span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#5b45ff]/10 px-2 py-0.5 text-xs font-semibold text-[#5b45ff]">
                  {unreadCount} unread
                </span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => navigate('/dashboard/connections/email')}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-gray-100 px-3 text-xs font-semibold text-gray-700 transition duration-200 hover:bg-gray-200 hover:text-gray-950"
            >
              Manage connection
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid lg:h-[calc(100%-4rem)] lg:grid-cols-[232px_380px_minmax(0,1fr)]">
          <aside className="flex min-h-[360px] flex-col border-b border-gray-100 bg-gray-50/70 p-4 lg:min-h-0 lg:border-b-0 lg:border-r">
            <button
              type="button"
              onClick={() => navigate('/dashboard/emails/template-builder')}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#7c3aed] px-4 text-sm font-semibold text-white shadow-sm shadow-[#7c3aed]/20 transition duration-200 hover:-translate-y-0.5 hover:bg-[#6d28d9] active:translate-y-0 active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Compose
            </button>

            <nav className="mt-5 space-y-1">
              {mailFolders.map((folder) => {
                const Icon = folder.icon;
                const isActive = folder.id === activeFolder;
                const count = folderCounts.get(folder.id) || 0;

                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setActiveFolder(folder.id)}
                    className={`group flex h-10 w-full items-center justify-between rounded-xl px-3 text-sm transition duration-200 ${
                      isActive
                        ? 'bg-white font-semibold text-gray-950 shadow-sm'
                        : 'text-gray-600 hover:bg-white hover:text-gray-950'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-4 w-4 transition duration-200 ${
                          isActive ? 'text-[#5b45ff]' : 'text-gray-500 group-hover:text-gray-700'
                        }`}
                      />
                      {folder.label}
                    </span>
                    {count > 0 ? (
                      <span className={isActive ? 'text-[#5b45ff]' : 'text-gray-400'}>{count}</span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            <div className="mt-auto rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-950">
                <ShieldCheck className="h-4 w-4 text-[#5b45ff]" />
                Connection status
              </div>
              <p className="mt-2 text-xs leading-5 text-gray-500">
                {hasEmailConnection
                  ? `${connection?.displayName || 'Mailbox'} is connected and ready to sync.`
                  : 'Connect an email provider to start syncing messages here.'}
              </p>
            </div>
          </aside>

          <section className="border-b border-gray-100 bg-white lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            {isLoading ? (
              <div className="flex h-72 items-center justify-center text-sm text-gray-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#5b45ff]" />
                Loading mailbox
              </div>
            ) : error ? (
              <div className="m-4 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            ) : !hasEmailConnection ? (
              <div className="m-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-5">
                <MailOpen className="h-6 w-6 text-[#5b45ff]" />
                <h2 className="mt-3 text-base font-semibold text-gray-950">Connect your mailbox</h2>
                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Once an email provider is connected, incoming messages will appear in this inbox.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard/emails?setup=1')}
                  className="mt-4 inline-flex h-10 items-center rounded-xl bg-[#5b45ff] px-4 text-sm font-semibold text-white transition duration-200 hover:bg-[#4f3df1] active:scale-95"
                >
                  Connect email
                </button>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="flex h-72 flex-col items-center justify-center px-8 text-center">
                <MailOpen className="h-8 w-8 text-gray-300" />
                <h2 className="mt-3 text-base font-semibold text-gray-950">No mail found</h2>
                <p className="mt-2 max-w-xs text-sm leading-6 text-gray-500">
                  Try a different folder or search term, then refresh the inbox.
                </p>
              </div>
            ) : (
              <motion.div
                variants={listVariants}
                initial="hidden"
                animate="visible"
                className="divide-y divide-gray-100"
              >
                {filteredMessages.map((message) => {
                  const isSelected = message.id === selectedMessage?.id;

                  return (
                    <motion.button
                      key={message.id}
                      type="button"
                      variants={rowVariants}
                      onClick={() => setSelectedMessageId(message.id)}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      transition={{ duration: 0.16, ease: [0.4, 0, 0.2, 1] }}
                      className={`block w-full px-5 py-4 text-left transition duration-200 ${
                        isSelected
                          ? 'bg-[#5b45ff]/10'
                          : 'bg-white hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {message.isUnread ? (
                              <span className="h-2 w-2 shrink-0 rounded-full bg-[#5b45ff]" />
                            ) : null}
                            <p
                              className={`truncate text-sm ${
                                message.isUnread ? 'font-semibold text-gray-950' : 'font-medium text-gray-700'
                              }`}
                            >
                              {getSenderLabel(message)}
                            </p>
                          </div>
                          <p
                            className={`mt-1 line-clamp-2 text-sm ${
                              message.isUnread ? 'font-semibold text-gray-950' : 'text-gray-700'
                            }`}
                          >
                            {message.subject || '(No subject)'}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">
                            {message.previewText || 'No preview available.'}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-gray-500">
                          {formatListDate(message.receivedAt)}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </section>

          <main className="min-h-[560px] bg-gray-50 lg:min-h-0 lg:overflow-y-auto">
            {selectedMessage ? (
              <div className="mx-auto max-w-5xl px-5 py-5 sm:px-8 sm:py-7">
                <div className="mb-6 flex flex-wrap items-center gap-1">
                  <MailActionButton icon={Reply} label="Reply" />
                  <MailActionButton icon={ReplyAll} label="Reply all" />
                  <MailActionButton icon={Forward} label="Forward" />
                  <MailActionButton icon={MailOpen} label="Mark as read" />
                  <MailActionButton icon={Star} label="Star" />
                  <MailActionButton icon={Trash2} label="Delete" />
                  <MailActionButton icon={Ban} label="Spam" />
                  <MailActionButton icon={Code2} label="View source" />
                  <MailActionButton icon={MoreHorizontal} label="More actions" />
                </div>

                <h2 className="text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">
                  {selectedMessage.subject || '(No subject)'}
                </h2>

                <motion.div
                  key={selectedMessage.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                  className="mt-6 rounded-[28px] bg-white p-5 shadow-sm ring-1 ring-gray-100 sm:p-6"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#5b45ff]/10 text-lg font-semibold text-[#5b45ff]">
                        {getSenderInitial(selectedMessage)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-gray-950">
                          {getSenderLabel(selectedMessage)}
                          {selectedMessage.fromEmail ? (
                            <span className="ml-1 font-normal text-[#5b45ff]">
                              &lt;{selectedMessage.fromEmail}&gt;
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-1 truncate text-sm text-gray-500">
                          To: {selectedMessage.to.length > 0 ? selectedMessage.to.join(', ') : connection?.emailAddress || 'Mailbox'}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-sm text-gray-500">
                      <span>{formatDetailDate(selectedMessage.receivedAt)}</span>
                      <button
                        type="button"
                        aria-label="Reply"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-500 transition duration-200 hover:bg-gray-100 hover:text-gray-950 active:scale-95"
                      >
                        <Reply className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-8 overflow-hidden rounded-2xl border border-gray-200 bg-white">
                    <iframe
                      key={selectedMessage.id}
                      title={selectedMessage.subject || 'Email preview'}
                      sandbox=""
                      srcDoc={buildEmailPreviewDocument(selectedMessage)}
                      className="h-[620px] w-full bg-white"
                    />
                  </div>
                </motion.div>
              </div>
            ) : (
              <div className="flex h-full min-h-[560px] flex-col items-center justify-center px-8 text-center">
                <MailOpen className="h-10 w-10 text-gray-300" />
                <h2 className="mt-4 text-lg font-semibold text-gray-950">Select an email</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-gray-500">
                  Choose a message from the list to read it in the preview pane.
                </p>
              </div>
            )}
          </main>
        </div>
      </div>
    </motion.div>
  );
}
