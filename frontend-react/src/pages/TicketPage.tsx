import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Ticket as TicketIcon } from 'lucide-react';
import { api } from '../services/api';
import type { Ticket } from '../types';
import { Empty, PageBar, Spinner } from '../components/ui';
import { TicketBody } from '../components/TicketSheet';

/** Deep link for a ticket (/tickets/:id) used by emails, calendar entries and wallet passes. */
export const TicketPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getTicketById(Number(id)).then((r) => (r.success && r.data ? setTicket(r.data) : setError(r.message || 'Ticket not found')));
  }, [id]);

  return (
    <div className="push">
      <PageBar title="Your ticket" back="/" />
      {error ? <Empty icon={<TicketIcon size={26} />} title="Ticket unavailable" body={error} action={<Link to="/" className="btn dark auto tap">Go home</Link>} />
        : !ticket ? <Spinner /> : (
          <div className="px-4 pt-2 pb-10 md:py-8 enter-f max-w-lg mx-auto">
            <div className="md:card md:p-6">
              <TicketBody ticket={ticket} />
              <div className="text-center mt-6"><Link to={`/events/${ticket.eventId}`} className="t-sm tlink">View event page</Link></div>
            </div>
          </div>
        )}
    </div>
  );
};
