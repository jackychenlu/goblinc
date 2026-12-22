// Goblinc runtime for C#. Runs the tree from an exported monster file.
//
// It never touches the scene: fill in the senses, call Tick(dt), then use Vx, Vy and Events.
// Plain C# 9 with no engine types, so it compiles in Unity, Godot .NET and MonoGame alike.
// Works in tiles and seconds. Same code as src/brain.ts.
using System;
using System.Collections.Generic;

namespace GoblincRuntime
{
    public sealed class Tree
    {
        public readonly string Type;
        public readonly List<Tree> Kids = new List<Tree>();
        public readonly Dictionary<string, double> P = new Dictionary<string, double>();
        public string Say = "";
        public Tree(string type, params Tree[] kids) { Type = type; Kids.AddRange(kids); }
        public Tree With(string name, double value) { P[name] = value; return this; }
        public Tree Saying(string text) { Say = text; return this; }

        // What the runtime remembers about this node.
        internal int At, Leg;
        internal bool On, Hit;
        internal double T, Tx, Ty, Until, Last = Brain.Never;
    }

    /// <summary>Type is "strike", "shoot", "burst" or "say". Only the fields that fit the type are set.</summary>
    public struct Happening
    {
        public string Type, Text;
        public double Damage, Reach, Speed, Dx, Dy;
    }

    public struct Spot
    {
        public double X, Y;
        public Spot(double x, double y) { X = x; Y = y; }
    }

    public sealed class Brain
    {
        internal const double Never = -1e9;
        private enum Status { Fail, Done, Busy }

        // Senses: set these before every tick.
        public double X, Y, HomeX, HomeY, PlayerX, PlayerY;
        /// <summary>Radians, 0 points along +x.</summary>
        public double PlayerFacing;
        /// <summary>Nothing solid stands between the two.</summary>
        public bool CanSee = true;
        /// <summary>0 to 100.</summary>
        public double Health = 100;
        /// <summary>Was hit since the last tick.</summary>
        public bool Hit;
        /// <summary>Living friends.</summary>
        public readonly List<Spot> Allies = new List<Spot>();
        /// <summary>Places the player cannot see right now.</summary>
        public readonly List<Spot> Cover = new List<Spot>();

        // Answers: read these after every tick.
        /// <summary>Tiles per second.</summary>
        public double Vx, Vy;
        /// <summary>Radians.</summary>
        public double Facing;
        /// <summary>Health to add now, in percent.</summary>
        public double Heal;
        public readonly List<Happening> Events = new List<Happening>();
        /// <summary>Which rule is acting, or -1.</summary>
        public int Rule = -1;
        /// <summary>Which action it is on.</summary>
        public string Doing = "";

        private readonly Tree root;
        private long seed;
        private double time, dt, lastHit = Never, seenAt = Never, seenX, seenY, dx, dy, dist;
        private bool seen;

        /// <summary>Give every monster its own tree, because the tree remembers where it is.</summary>
        public Brain(Tree tree, long seed = 1)
        {
            root = tree;
            this.seed = Math.Max(1, seed % 2147483647);
        }

        public void Tick(double delta)
        {
            dt = delta;
            Vx = 0; Vy = 0; Heal = 0; Events.Clear(); Rule = -1; Doing = "";
            dx = PlayerX - X; dy = PlayerY - Y;
            dist = Length(dx, dy);
            if (Hit) lastHit = time;
            Run(root);
            time += dt;
        }

        private static void Stop(Tree n)
        {
            n.At = 0; n.On = false; n.T = 0;
            for (int i = 0; i < n.Kids.Count; i++) Stop(n.Kids[i]);
        }

        private Status Run(Tree n)
        {
            switch (n.Type)
            {
                case "selector":
                    for (int i = 0; i < n.Kids.Count; i++)
                    {
                        Status r = Run(n.Kids[i]);
                        if (r == Status.Fail) continue;
                        for (int j = i + 1; j < n.Kids.Count; j++) Stop(n.Kids[j]);
                        Rule = i;
                        return r;
                    }
                    return Status.Fail;
                case "reactive":
                    for (int i = 0; i < n.Kids.Count; i++)
                    {
                        Status r = Run(n.Kids[i]);
                        if (r == Status.Done) continue;
                        if (r == Status.Fail) Stop(n);
                        return r;
                    }
                    return Status.Done;
                case "sequence":
                    while (n.At < n.Kids.Count)
                    {
                        Status r = Run(n.Kids[n.At]);
                        if (r == Status.Busy) return Status.Busy;
                        if (r == Status.Fail) { Stop(n); return Status.Fail; }
                        n.At++;
                    }
                    n.At = 0;
                    return Status.Done;
                case "not":
                    return Run(n.Kids[0]) == Status.Done ? Status.Fail : Status.Done;
                case "every":
                    if (time - n.Last < n.P["seconds"]) return Status.Fail;
                    n.Last = time;
                    return Status.Done;
                case "sees_player": case "lost_player": case "player_within": case "player_watching":
                case "health_below": case "was_hit": case "far_from_home": case "ally_within":
                    return Check(n) ? Status.Done : Status.Fail;
            }
            if (!n.On) { n.On = true; n.T = 0; n.Hit = false; n.Until = 0; n.Tx = X; n.Ty = Y; }
            Doing = n.Type;
            Status result = Act(n);
            if (result == Status.Busy) n.T += dt; else n.On = false;
            return result;
        }

        private bool Check(Tree n)
        {
            switch (n.Type)
            {
                case "sees_player":
                    if (!CanSee || dist > n.P["range"]) return false;
                    if (n.P["cone"] < 360 && Turn(Facing, Math.Atan2(dy, dx)) > n.P["cone"] * Math.PI / 360) return false;
                    seen = true; seenAt = time; seenX = PlayerX; seenY = PlayerY;
                    return true;
                case "lost_player": return seen && time > seenAt && time - seenAt <= n.P["seconds"];
                case "player_within": return dist <= n.P["range"];
                case "player_watching": return CanSee && Turn(PlayerFacing, Math.Atan2(-dy, -dx)) <= n.P["cone"] * Math.PI / 360;
                case "health_below": return Health < n.P["percent"];
                case "was_hit": return time - lastHit <= n.P["seconds"];
                case "far_from_home": return Length(HomeX - X, HomeY - Y) > n.P["range"];
                case "ally_within":
                    for (int i = 0; i < Allies.Count; i++)
                        if (Length(Allies[i].X - X, Allies[i].Y - Y) <= n.P["range"]) return true;
                    return false;
            }
            return false;
        }

        private Status Act(Tree n)
        {
            switch (n.Type)
            {
                case "wander":
                    if (n.T == 0 || Length(n.Tx - X, n.Ty - Y) < 0.2 || time > n.Until + 4)
                    {
                        double a = Random() * 2 * Math.PI, r = Math.Sqrt(Random()) * n.P["radius"];
                        n.Tx = HomeX + Math.Cos(a) * r; n.Ty = HomeY + Math.Sin(a) * r;
                        n.Until = time + 0.3 + Random() * 0.9;
                    }
                    if (time >= n.Until) MoveTo(n.Tx, n.Ty, n.P["speed"]);
                    return Status.Busy;
                case "patrol":
                {
                    if (n.T == 0) n.Until = time;
                    double r = n.P["radius"];
                    double cx = HomeX + (n.Leg == 1 || n.Leg == 2 ? r : -r), cy = HomeY + (n.Leg >= 2 ? r : -r);
                    if (MoveTo(cx, cy, n.P["speed"]) < 0.2 || time > n.Until + 6) { n.Leg = (n.Leg + 1) % 4; n.Until = time; }
                    return Status.Busy;
                }
                case "chase":
                    if (dist <= n.P["reach"]) { Look(); return Status.Done; }
                    Move(dx, dy, n.P["speed"]);
                    return Status.Busy;
                case "flee":
                    if (dist >= n.P["range"]) return Status.Done;
                    if (dist < 1e-6) Move(1, 0, n.P["speed"]); else Move(-dx, -dy, n.P["speed"]);
                    return Status.Busy;
                case "circle":
                {
                    if (n.T == 0 || time > n.Until) { n.Leg = Random() < 0.5 ? -1 : 1; n.Until = time + 2 + Random() * 2; }
                    double d = Math.Max(dist, 1e-6), off = Math.Max(-1, Math.Min(1, d - n.P["range"]));
                    Move(-dy / d * n.Leg + dx / d * off, dx / d * n.Leg + dy / d * off, n.P["speed"]);
                    Look();
                    return Status.Busy;
                }
                case "search":
                    if (!seen) return Status.Fail;
                    if (n.T > 5) return Status.Done;
                    return MoveTo(seenX, seenY, n.P["speed"]) < 0.3 ? Status.Done : Status.Busy;
                case "go_home":
                    return MoveTo(HomeX, HomeY, n.P["speed"]) < 0.3 ? Status.Done : Status.Busy;
                case "hide":
                {
                    int best = -1;
                    double near = 1e9;
                    for (int i = 0; i < Cover.Count; i++)
                    {
                        double d = Length(Cover[i].X - X, Cover[i].Y - Y);
                        if (d < near && Length(Cover[i].X - PlayerX, Cover[i].Y - PlayerY) >= 1.5) { near = d; best = i; }
                    }
                    if (best < 0) return Status.Fail;
                    return MoveTo(Cover[best].X, Cover[best].Y, n.P["speed"]) < 0.25 ? Status.Done : Status.Busy;
                }
                case "strike":
                    Look();
                    if (n.T < n.P["windup"]) return Status.Busy;
                    Events.Add(new Happening { Type = "strike", Damage = n.P["damage"], Reach = n.P["reach"] });
                    return Status.Done;
                case "shoot":
                {
                    Look();
                    if (n.T < n.P["windup"]) return Status.Busy;
                    double d = Math.Max(dist, 1e-6);
                    Events.Add(new Happening { Type = "shoot", Damage = n.P["damage"], Speed = n.P["speed"], Dx = dx / d, Dy = dy / d });
                    return Status.Done;
                }
                case "dash":
                    if (n.T == 0 || n.T < n.P["windup"]) { Look(); n.Tx = dx; n.Ty = dy; }
                    if (n.T < n.P["windup"]) return Status.Busy;
                    if (n.T >= n.P["windup"] + n.P["seconds"]) return Status.Done;
                    Move(n.Tx, n.Ty, n.P["speed"]);
                    if (!n.Hit && dist <= 0.9)
                    {
                        n.Hit = true;
                        Events.Add(new Happening { Type = "strike", Damage = n.P["damage"], Reach = 0.9 });
                    }
                    return Status.Busy;
                case "burst":
                    Look();
                    if (n.T < n.P["windup"]) return Status.Busy;
                    Events.Add(new Happening { Type = "burst", Damage = n.P["damage"], Reach = n.P["reach"] });
                    return Status.Done;
                case "rest":
                    if (Health >= 100) return Status.Done;
                    Heal = n.P["percent"] * dt;
                    return Status.Busy;
                case "pause":
                    if (n.T == 0 && n.Say != "") Events.Add(new Happening { Type = "say", Text = n.Say });
                    return n.T >= n.P["seconds"] ? Status.Done : Status.Busy;
            }
            return Status.Fail;
        }

        private void Look() { if (dist > 1e-6) Facing = Math.Atan2(dy, dx); }

        private void Move(double x, double y, double speed)
        {
            double l = Length(x, y);
            if (l < 1e-6) { Vx = 0; Vy = 0; return; }
            Vx = x / l * speed; Vy = y / l * speed;
            Facing = Math.Atan2(y, x);
        }

        private double MoveTo(double x, double y, double speed)
        {
            double d = Length(x - X, y - Y);
            Move(x - X, y - Y, Math.Min(speed, d / Math.Max(dt, 1e-6)));
            return d;
        }

        private double Random()
        {
            seed = seed * 16807 % 2147483647;
            return (seed - 1) / 2147483646.0;
        }

        private static double Length(double a, double b) { return Math.Sqrt(a * a + b * b); }

        private static double Turn(double a, double b)
        {
            double d = Math.Abs(a - b) % (2 * Math.PI);
            return d > Math.PI ? 2 * Math.PI - d : d;
        }
    }
}
