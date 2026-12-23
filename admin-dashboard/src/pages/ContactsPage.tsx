import { useState } from "react";
import { Mail } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { timeAgo } from "@/lib/format";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Contact = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
};

export function ContactsPage() {
  const { data, error } = useApi<{ contacts: Contact[] }>("/v1/admin/contacts");
  const [open, setOpen] = useState<Contact | null>(null);
  const contacts = data?.contacts;

  return (
    <>
      <PageHeader title="Contact messages" description="Latest 100 messages from the wpseemol.site contact form." />
      <ErrorNote>{error}</ErrorNote>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">From</TableHead>
                <TableHead>Message</TableHead>
                <TableHead className="hidden pr-4 text-right sm:table-cell">Received</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!contacts
                ? Array.from({ length: 5 }, (_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={3} className="px-4">
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                : contacts.map((c) => (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => setOpen(c)}>
                      <TableCell className="pl-4 align-top">
                        <p className="font-medium">{c.name}</p>
                        <p className="text-xs text-muted">{c.email}</p>
                      </TableCell>
                      <TableCell className="max-w-0 w-full">
                        <p className="truncate font-medium">{c.subject || "No subject"}</p>
                        <p className="truncate text-xs text-muted">{c.message}</p>
                      </TableCell>
                      <TableCell className="hidden pr-4 text-right text-xs whitespace-nowrap text-muted sm:table-cell">
                        {timeAgo(c.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
          {contacts && !contacts.length ? <p className="py-10 text-center text-sm text-muted">No messages yet.</p> : null}
        </CardContent>
      </Card>

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{open?.subject || "No subject"}</DialogTitle>
            <DialogDescription>
              {open?.name} · {open?.email}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="mb-3 flex items-center gap-2">
              <Badge variant="secondary">{open?.status}</Badge>
              <span className="text-xs text-muted">{open ? new Date(open.createdAt).toLocaleString() : ""}</span>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{open?.message}</p>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(null)}>
              Close
            </Button>
            <Button asChild>
              <a href={open ? `mailto:${encodeURIComponent(open.email)}?subject=${encodeURIComponent(`Re: ${open.subject || ""}`)}` : "#"}>
                <Mail /> Reply by email
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
