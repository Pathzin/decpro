import { Icon, type IconName } from "./icon";
export function StatCard({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return <div className="stat-card"><div className="stat-heading"><span>{label}</span><Icon name={icon} /></div><p className="stat-value">{value}</p></div>;
}
const events = [
  { couple: "Ana & Lucas", day: "17", month: "OUT", date: "2027-10-17", venue: "Villa Garden" },
  { couple: "Mariana & Pedro", day: "24", month: "OUT", date: "2027-10-24", venue: "Casa dos Ipês" },
  { couple: "Beatriz & Rafael", day: "06", month: "NOV", date: "2027-11-06", venue: "Quinta da Serra" },
];
export function UpcomingEvents() {
  return <>
    <section className="featured-event" aria-labelledby="next-event-title"><div className="featured-copy"><p className="eyebrow" id="next-event-title">Próximo evento</p><h2>Ana <span>&</span> Lucas</h2><div className="event-details"><span><Icon name="calendar" /><time dateTime="2027-10-17">17 de outubro de 2027</time></span><span><Icon name="pin" />Villa Garden</span></div></div><div className="event-monogram" aria-hidden="true"><span>A</span><i>&</i><span>L</span></div></section>
    <section className="upcoming-events" aria-labelledby="upcoming-title"><div className="section-heading"><h2 id="upcoming-title">Próximos eventos</h2><span>Na sua agenda</span></div><ul className="event-list">
      {events.map(event => <li className="event-row" key={event.date}><time className="date-tile" dateTime={event.date}><strong>{event.day}</strong><span>{event.month}</span></time><div className="event-name"><h3>{event.couple}</h3><p>{event.venue}</p></div><span className="event-type">Casamento</span><span className="event-year">2027</span></li>)}
    </ul></section>
  </>;
}
