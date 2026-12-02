import { NotificationList } from "@/components/shell/NotificationList";
import { Card, PageHeader } from "@/components/ui";
import { now } from "@/lib/clock";
import * as repo from "@/lib/repo";
import { currentUser } from "@/lib/session";

export default async function NotificationsPage() {
  const user = await currentUser();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" subtitle={`Alerts for ${user.name}.`} />
      <Card>
        <NotificationList items={repo.notificationsFor(user.id, 100)} serverNow={now()} />
      </Card>
    </div>
  );
}
