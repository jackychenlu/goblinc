// The C# half of the comparison. See ../cases.ts. The test copies this next to the runtime, the exported monsters and cases.txt.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using GoblincRuntime;

static class Probe
{
    static string N(double v) { return v.ToString("F5", CultureInfo.InvariantCulture); }

    static void Main(string[] args)
    {
        var output = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
        Brain b = null;
        string id = "";
        foreach (string row in File.ReadLines(args[0]))
        {
            string[] w = row.Split(' ');
            if (w[0] == "case")
            {
                id = w[1];
                b = new Brain((Tree)Type.GetType(w[2]).GetMethod("Grow").Invoke(null, null), 42);
                continue;
            }
            var v = new Queue<double>();
            foreach (string s in w) v.Enqueue(double.Parse(s, CultureInfo.InvariantCulture));
            b.X = v.Dequeue(); b.Y = v.Dequeue(); b.HomeX = v.Dequeue(); b.HomeY = v.Dequeue();
            b.PlayerX = v.Dequeue(); b.PlayerY = v.Dequeue(); b.PlayerFacing = v.Dequeue();
            b.CanSee = v.Dequeue() == 1; b.Health = v.Dequeue(); b.Hit = v.Dequeue() == 1;
            foreach (var list in new[] { b.Allies, b.Cover })
            {
                list.Clear();
                for (double k = v.Dequeue(); k > 0; k--) list.Add(new Spot(v.Dequeue(), v.Dequeue()));
            }
            b.Tick(0.05);
            var line = new List<string> { id, b.Rule.ToString(), b.Doing == "" ? "-" : b.Doing, N(b.Vx), N(b.Vy), N(b.Facing), N(b.Heal) };
            foreach (var e in b.Events)
            {
                if (e.Type == "say") line.Add("say:" + e.Text.Replace(' ', '_'));
                else if (e.Type == "shoot") line.Add("shoot:" + N(e.Damage) + ":" + N(e.Speed) + ":" + N(e.Dx) + ":" + N(e.Dy));
                else line.Add(e.Type + ":" + N(e.Damage) + ":" + N(e.Reach));
            }
            output.WriteLine(string.Join(" ", line));
        }
        output.Flush();
    }
}
